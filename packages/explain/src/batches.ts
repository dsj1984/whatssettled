import { type BatchModel, BatchRejected, type ModelReply, type ModelRequest } from './model.ts';
import {
  addUsage,
  type Charge,
  leftInRound,
  leftUnderCeiling,
  MONTHLY_CAP_USD,
  NO_USAGE,
  type Round,
  spentInMonth,
} from './money.ts';
import type { BatchRecord } from './state.ts';

/** For a request that the results do not mention. */
export const MISSING: ModelReply = {
  json: null,
  reason: 'missing from the results',
  usage: NO_USAGE,
  usd: 0,
};

export interface BatchesOptions<R> {
  /** The record of what was sent and spent. Changed in place. */
  readonly batches: BatchRecord[];
  /** What other work has spent or promised under the same cap. */
  readonly otherCharges?: () => readonly Charge[];
  readonly model: BatchModel<R>;
  /** Writes the record to disk. Called before and after anything that costs money. */
  readonly save: () => Promise<void>;
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
  readonly capUsd?: number;
}

/**
 * Sends batches and keeps the books. The most a batch can cost counts against
 * the monthly cap before it is sent, and the real cost replaces it afterwards.
 */
export class Batches<R = ModelRequest> {
  readonly #options: BatchesOptions<R>;

  constructor(options: BatchesOptions<R>) {
    this.#options = options;
  }

  get #now(): Date {
    return this.#options.now?.() ?? new Date();
  }

  #log(line: string): void {
    this.#options.log?.(line);
  }

  get running(): boolean {
    return this.#options.batches.some((batch) => batch.settled === null);
  }

  /** A run died while creating a batch. It may be running, so its price stays on the books. */
  forgetLost(): void {
    for (const batch of this.#options.batches) {
      if (batch.id !== null || batch.settled !== null) continue;
      batch.settled = {
        usd: batch.reserved_usd,
        input_tokens: 0,
        output_tokens: 0,
        at: this.#now.toISOString(),
      };
      this.#log(
        `Lost track of a batch. Counting its full ${batch.reserved_usd.toFixed(2)} dollars.`,
      );
    }
  }

  /** Books the cost of every finished batch and hands over its replies. */
  async collect(
    receive: (batchId: string, replies: ReadonlyMap<string, ModelReply>) => void,
  ): Promise<void> {
    for (const batch of this.#options.batches) {
      if (batch.settled !== null || batch.id === null) continue;
      const replies = await this.#options.model.collect(batch.id);
      if (replies === null) continue;
      const all = [...replies.values()];
      const usage = all.reduce((sum, each) => addUsage(sum, each.usage), NO_USAGE);
      const usd = all.reduce((sum, each) => sum + each.usd, 0);
      batch.settled = { ...usage, usd, at: this.#now.toISOString() };
      receive(batch.id, replies);
      const regions = [...new Set(all.flatMap((each) => each.region ?? []))].join(', ');
      const where = regions && ` (region: ${regions})`;
      this.#log(`Batch ${batch.id} cost $${usd.toFixed(3)}${where}.`);
    }
  }

  /** Whether this much more is sure to stay under the cap, or within the round that pays. */
  hasRoomFor(usd: number, round?: Round): boolean {
    const everything = [...this.#options.batches, ...(this.#options.otherCharges?.() ?? [])];
    if (usd > leftUnderCeiling(everything, this.#now)) {
      this.#log('The ceiling over all spending is reached. The rest waits.');
      return false;
    }
    if (round) {
      if (usd <= leftInRound(this.#options.batches, round)) return true;
      this.#log(`The money for the round "${round}" does not cover more now. The rest waits.`);
      return false;
    }
    const { capUsd = MONTHLY_CAP_USD } = this.#options;
    const spent = spentInMonth(everything, this.#now);
    if (spent + usd <= capUsd) return true;
    this.#log(`The monthly limit of $${capUsd} is reached. The rest waits.`);
    return false;
  }

  async send(
    requests: readonly R[],
    reservedUsd: number,
    onSent: (batchId: string) => void,
    round?: Round,
  ): Promise<void> {
    if (requests.length === 0) return;
    const { batches, model, save } = this.#options;
    const batch: BatchRecord = {
      id: null,
      submitted_at: this.#now.toISOString(),
      reserved_usd: reservedUsd,
      settled: null,
      ...(round && { round }),
    };
    batches.push(batch);
    await save();
    let id: string;
    try {
      id = await model.submit(requests);
    } catch (error) {
      if (error instanceof BatchRejected) {
        batches.splice(batches.indexOf(batch), 1);
        await save();
      }
      throw error;
    }
    batch.id = id;
    onSent(id);
    await save();
    this.#log(`Batch ${id}: ${requests.length} requests, at most $${reservedUsd.toFixed(2)}.`);
  }
}

import { type Limit, limitOf, type Notice, refusalOf } from './limits.ts';
import { type BatchModel, BatchRejected, type ModelReply, type ModelRequest } from './model.ts';
import {
  addUsage,
  type Charge,
  type Key,
  leftInRound,
  leftOnKey,
  NO_USAGE,
  POOL,
  type Round,
  spentInMonth,
  WRITING_CAP_USD,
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
  /** For the reading jobs: what the writing jobs have spent, under caps of their own. */
  readonly writing?: () => readonly Charge[];
  readonly model: BatchModel<R>;
  /** Writes the record to disk. Called before and after anything that costs money. */
  readonly save: () => Promise<void>;
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
  /** The monthly limit of this work, if it is not the one on writing. */
  readonly capUsd?: number;
}

/**
 * Sends batches and keeps the books. The most a batch can cost counts against
 * the monthly cap before it is sent, and the real cost replaces it afterwards.
 */
export class Batches<R = ModelRequest> {
  readonly #options: BatchesOptions<R>;
  /** Keys that the provider turned down, which must not stop the work on the other. */
  readonly #refused = new Set<Key>();
  /** The limit in the way of the last request that had no room. */
  #inTheWay: Limit | null = null;
  /** What waits for each limit now. */
  readonly #held = new Map<string, Notice>();
  /** What happened to the keys during this run. */
  readonly #keyNotices = new Map<string, Notice>();

  constructor(options: BatchesOptions<R>) {
    this.#options = options;
  }

  get #now(): Date {
    return this.#options.now?.() ?? new Date();
  }

  #log(line: string): void {
    this.#options.log?.(line);
  }

  /** Without the batches of a key that this run does not hold, for which waiting is no use. */
  get running(): boolean {
    return this.#options.batches.some(
      (batch) => batch.settled === null && this.#holds(batch.key ?? 'usual'),
    );
  }

  #holds(key: Key): boolean {
    return this.#options.model.has?.(key) ?? true;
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
    this.#held.clear();
    for (const batch of this.#options.batches) {
      if (batch.settled !== null || batch.id === null) continue;
      const key = batch.key ?? 'usual';
      if (!this.#holds(key)) continue;
      const replies = await this.#options.model.collect(batch.id, key);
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

  /** The first key that surely has this much left. */
  #keyFor(usd: number): Key | null {
    const { batches, otherCharges, writing } = this.#options;
    const charges = [...batches, ...(otherCharges?.() ?? []), ...(writing?.() ?? [])];
    const job = writing ? 'reading' : 'writing';
    const held = POOL.filter((key) => this.#holds(key) && !this.#refused.has(key));
    return held.find((key) => usd <= leftOnKey(key, charges, this.#now, job)) ?? null;
  }

  /** Whether this much more is sure to stay under every limit. */
  hasRoomFor(usd: number, round?: Round): boolean {
    this.#inTheWay = null;
    if (!POOL.some((key) => this.#holds(key))) {
      this.#log('There is no key, so this waits.');
      return false;
    }
    this.#inTheWay = this.#limitOn(usd, round);
    if (this.#inTheWay) this.#log(`${this.#inTheWay.title}. The rest waits.`);
    return this.#inTheWay === null;
  }

  #limitOn(usd: number, round: Round | undefined): Limit | null {
    const { batches, otherCharges, writing, capUsd = WRITING_CAP_USD } = this.#options;
    const everything = [...batches, ...(otherCharges?.() ?? [])];
    const left = round
      ? leftInRound(everything, round, this.#now)
      : capUsd - spentInMonth(everything, this.#now);
    if (usd > left) return limitOf(round ?? (writing ? 'reading' : 'writing'), this.#now, capUsd);
    return this.#keyFor(usd) ? null : limitOf('keys', this.#now);
  }

  /** Notes how much work has to wait because the last request had no room. */
  hold(waiting: number, usdEach: number): void {
    if (!this.#inTheWay) return;
    const { title } = this.#inTheWay;
    const known = this.#held.get(title);
    this.#held.set(title, {
      ...this.#inTheWay,
      waiting: (known?.waiting ?? 0) + waiting,
      usd: (known?.usd ?? 0) + waiting * usdEach,
    });
  }

  /**
   * What the owner should hear about. While a batch runs, its highest possible price is
   * promised, and room can come back, so nothing counts as held until all have ended.
   */
  get notices(): Notice[] {
    return [...this.#keyNotices.values(), ...(this.running ? [] : this.#held.values())];
  }

  async send(
    requests: readonly R[],
    reservedUsd: number,
    onSent: (batchId: string) => void,
    round?: Round,
  ): Promise<void> {
    if (requests.length === 0) return;
    const { batches, model, save } = this.#options;
    const key = this.#keyFor(reservedUsd);
    if (!key) return;
    const batch: BatchRecord = {
      id: null,
      submitted_at: this.#now.toISOString(),
      reserved_usd: reservedUsd,
      settled: null,
      key,
      ...(round && { round }),
    };
    batches.push(batch);
    await save();
    let id: string;
    try {
      id = await model.submit(requests, key);
    } catch (error) {
      if (!(error instanceof BatchRejected)) throw error;
      batches.splice(batches.indexOf(batch), 1);
      await save();
      this.#refused.add(key);
      // With no other key to try, someone has to look at it.
      if (!this.#keyFor(reservedUsd)) throw error;
      this.#log(`One key was refused, so another pays. ${error.message}`);
      const notice = refusalOf(key, this.#now);
      this.#keyNotices.set(notice.title, notice);
      return this.send(requests, reservedUsd, onSent, round);
    }
    const [first] = POOL;
    if (first && key !== first && this.#holds(first) && !this.#refused.has(first)) {
      const limit = limitOf(first, this.#now);
      this.#keyNotices.set(limit.title, { ...limit, waiting: 0, usd: 0 });
    }
    batch.id = id;
    onSent(id);
    await save();
    this.#log(`Batch ${id}: ${requests.length} requests, at most $${reservedUsd.toFixed(2)}.`);
  }
}

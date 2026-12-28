import type { Dataset, PaperProblem } from '@whatssettled/core';
import {
  Batches,
  type BatchModel,
  type Charge,
  CurrentVersions,
  describeProblem,
  MISSING,
  type ModelReply,
  type Notice,
  READING_CAP_USD,
  type ReferenceReader,
  ReferenceUnavailable,
  TYPICAL_USD,
  type Wording,
  wordingsByProblem,
  worstCost,
} from '@whatssettled/explain';
import {
  findQuote,
  READ_BY,
  READER_MAX_OUTPUT,
  READER_MODEL,
  READER_PROMPTS,
  type Reading,
  type ReadRequest,
  readingSchema,
  weaker,
} from './reading.ts';
import type { DiscoverState, Lead } from './state.ts';

/** A batch that is lost with its run costs no more than this many readings. */
const MAX_PER_BATCH = 40;

export interface PaperReaderOptions {
  readonly data: Dataset;
  readonly state: DiscoverState;
  readonly model: BatchModel<ReadRequest>;
  readonly files: Pick<ReferenceReader, 'readSourceFile'>;
  /** Writes records and state to disk. Called before and after anything that costs money. */
  readonly save: () => Promise<void>;
  /** What the search for new sources spent. Both stay under one limit. */
  readonly otherCharges?: () => readonly Charge[];
  /** What the writing jobs spent. The keys pay for both. */
  readonly writing?: () => readonly Charge[];
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
}

/**
 * Has a model read what the papers say about our problems. One run sends the
 * questions and a later one collects the answers. Whoever says that a paper
 * settles or advances a problem is checked by a second reader.
 */
export class PaperReader {
  readonly #options: PaperReaderOptions;
  readonly #batches: Batches<ReadRequest>;
  readonly #wordings: ReadonlyMap<string, readonly Wording[]>;

  constructor(options: PaperReaderOptions) {
    this.#options = options;
    this.#batches = new Batches({
      ...options,
      batches: options.state.batches,
      capUsd: READING_CAP_USD,
    });
    // Many famous problems come from a list without sentences, and have only our wording.
    this.#wordings = wordingsByProblem(options.data, new CurrentVersions(options.data), {
      withOurs: true,
    });
  }

  /** Limits that hold work back, and keys that failed. */
  get notices(): Notice[] {
    return this.#batches.notices;
  }

  /** Takes in the answers of finished batches. Returns how many leads were decided. */
  async collect(): Promise<number> {
    const { state, save } = this.#options;
    const before = state.leads.length;
    this.#batches.forgetLost();
    await this.#batches.collect((batchId, replies) => {
      for (const lead of state.leads.filter((each) => each.batch_id === batchId)) {
        lead.batch_id = null;
        this.#receive(lead, replies.get(requestId(lead)) ?? MISSING);
      }
    });
    await save();
    return before - state.leads.length;
  }

  /** Sends what waits, as far as the monthly limit allows. Returns how many. */
  async send(): Promise<number> {
    const { state } = this.#options;
    // Finish what is started first. Then what gives a number, then the newest.
    const waiting = state.leads
      .filter((lead) => lead.batch_id === null)
      .sort(
        (a, b) =>
          Number(b.stage === 'check') - Number(a.stage === 'check') ||
          Number(b.rule === 'number') - Number(a.rule === 'number') ||
          (a.paper_id < b.paper_id ? 1 : -1),
      )
      .slice(0, MAX_PER_BATCH);
    const requests: ReadRequest[] = [];
    const sent: Lead[] = [];
    let reserved = 0;
    for (const lead of waiting) {
      const user = await this.#describe(lead);
      if (user === null) continue;
      const prompt = READER_PROMPTS[lead.stage] + user;
      const cost = worstCost(prompt, READER_MODEL, READER_MAX_OUTPUT);
      if (!this.#batches.hasRoomFor(reserved + cost)) {
        this.#batches.hold(waiting.length - requests.length, TYPICAL_USD.paper);
        break;
      }
      reserved += cost;
      requests.push({ id: requestId(lead), stage: lead.stage, user });
      sent.push(lead);
    }
    await this.#batches.send(requests, reserved, (batchId) => {
      for (const lead of sent) lead.batch_id = batchId;
    });
    return sent.length;
  }

  async #describe(lead: Lead): Promise<string | null> {
    const { data, files, log } = this.#options;
    const { problem_id } = lead;
    const problem = data.problems.find((row) => row.id === problem_id);
    if (problem?.lifecycle !== 'active') return null;
    const wordings = this.#wordings.get(problem_id) ?? [];
    const names = {
      aliases: data.aliases
        .filter((row) => row.problem_id === problem_id && row.kind === 'name')
        .map((row) => row.alias),
      fields: data.problem_fields
        .filter((row) => row.problem_id === problem_id)
        .map((row) => data.fields.find((field) => field.id === row.field_id)?.name ?? row.field_id),
    };
    let about: string;
    try {
      about = await describeProblem(problem, wordings, names, files);
    } catch (error) {
      if (!(error instanceof ReferenceUnavailable)) throw error;
      log?.(`${lead.paper_id} waits for the next run. ${error.message}.`);
      return null;
    }
    // Only statements that we have a text for can be judged, so only they are offered.
    const ids = wordings.map(({ statement }) => `${statement.id}: ${statement.label}`);
    return [
      `<problem>\n${about}\n\nIdentifiers of the statements, in the same order:\n${ids.join('\n') || 'none'}\n</problem>`,
      `<paper kind="${data.papers.find((row) => row.id === lead.paper_id)?.kind ?? 'paper'}">\nTitle: ${lead.title}\n\nAbstract: ${lead.abstract}\n\nComments: ${lead.comments || 'none'}\n</paper>`,
      ...(lead.reading
        ? [
            `<first_reading>\n${lead.reading.verdict} ${lead.reading.statement_ids.join(' ')}\n${lead.reading.quote}\n</first_reading>`,
          ]
        : []),
    ].join('\n\n');
  }

  #receive(lead: Lead, reply: ModelReply): void {
    const answer = readingSchema.safeParse(reply.json);
    const quote = answer.success ? findQuote(answer.data.quote, lead) : null;
    if (!answer.success || quote === null) {
      const reason = answer.success ? 'the quote is not in the paper' : reply.reason;
      if (lead.retried) this.#finish(lead, null, reason ?? 'the reply has the wrong shape');
      else lead.retried = true;
      return;
    }
    const known = new Set(
      (this.#wordings.get(lead.problem_id) ?? []).map(({ statement }) => statement.id),
    );
    const reading: Reading = {
      ...answer.data,
      quote,
      statement_ids: [...new Set(answer.data.statement_ids)].filter((id) => known.has(id)),
    };
    if (lead.reading) {
      const agreed = weaker(lead.reading, reading);
      this.#finish(lead, agreed, `${lead.reading.verdict}, then ${reading.verdict}`);
    } else if (reading.verdict === 'settles' || reading.verdict === 'partial') {
      Object.assign(lead, { reading, stage: 'check', retried: false });
    } else this.#finish(lead, { ...reading, statement_ids: [] }, reading.verdict);
  }

  #finish(lead: Lead, reading: Reading | null, reason: string): void {
    const { data, state, log, now } = this.#options;
    state.leads = state.leads.filter((each) => each !== lead);
    log?.(`${lead.paper_id} for ${lead.problem_id}: ${reason}`);

    const isRow = (row: PaperProblem) =>
      row.paper_id === lead.paper_id && row.problem_id === lead.problem_id;
    const others = data.paper_problems.filter((row) => !isRow(row));
    // The number in a paper leaves no doubt. In a post it can be a passing remark.
    const kind = data.papers.find((row) => row.id === lead.paper_id)?.kind ?? 'paper';
    const listed = lead.rule === 'number' && kind === 'paper';
    // Nobody can tell what it says, so the page goes on saying that it was not read.
    if (!reading && lead.rule === 'name' && data.paper_problems.some(isRow)) return;
    // A name that belongs to something else, or is only mentioned, was a false lead.
    const off = !reading || reading.verdict === 'different' || reading.verdict === 'mentions';
    if (!listed && off) {
      data.paper_problems = others;
      return;
    }
    const says = reading?.verdict === 'different' ? 'mentions' : (reading?.verdict ?? null);
    data.paper_problems = [
      ...others,
      {
        paper_id: lead.paper_id,
        problem_id: lead.problem_id,
        match_rule: lead.rule === 'number' ? 'number' : 'name',
        says,
        conditional: reading?.conditional ?? false,
        statement_ids_json: reading?.statement_ids ?? [],
        quote: reading?.quote ?? null,
        read_by: reading ? READ_BY : null,
        read_at: reading ? (now?.() ?? new Date()).toISOString() : null,
      },
    ];
  }
}

/** The API allows letters, digits, hyphens and underscores. */
function requestId({ paper_id, problem_id, stage }: Lead): string {
  return `${paper_id.replace(/[^\w-]/g, '_')}-${problem_id}-${stage}`;
}

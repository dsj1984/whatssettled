import { type Dataset, type Explanation, explanationBody } from '@whatssettled/core';
import { keepOldText } from './decide.ts';
import type { ExtraReading } from './extra-reading.ts';
import { lintDraft } from './lint.ts';
import { type BatchModel, BatchRejected, type ModelReply, type ModelRequest } from './model.ts';
import {
  addUsage,
  costOf,
  MODEL,
  MONTHLY_CAP_USD,
  NO_USAGE,
  spentInMonth,
  worstCost,
} from './money.ts';
import { buildPack, type Pack } from './pack.ts';
import {
  CHECK_PROMPT,
  checkRequest,
  DRAFT_PROMPT,
  draftRequest,
  PROMPT_VERSION,
  redraftRequest,
} from './prompts.ts';
import { type ReferenceReader, ReferenceUnavailable } from './references.ts';
import { checkSchema, draftSchema, isBlocking } from './schema.ts';
import { MAX_EXPLAINED, selectProblems } from './select.ts';
import type { ExplainState, Item } from './state.ts';
import { CurrentVersions } from './versions.ts';

/** The first draft and the two redrafts that SPEC 4.6 allows. */
const MAX_ATTEMPTS = 3;

export interface Work {
  readonly data: Dataset;
  readonly state: ExplainState;
  readonly extra: ExtraReading;
  readonly reader: ReferenceReader;
  readonly model: BatchModel;
  /** Writes explanations and state to disk. Called before and after anything that costs money. */
  readonly save: () => Promise<void>;
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
  readonly limit?: number;
  readonly capUsd?: number;
}

/**
 * Takes every step that can be taken now: collects finished batches, publishes
 * or sends back what they hold, picks new problems, and sends the next batch.
 * It keeps everything it needs in `state`, so any run can carry on from the last.
 */
export class Explainer {
  readonly #work: Work;
  readonly #versions: CurrentVersions;
  readonly #packs = new Map<string, Pack>();
  /** Problems whose sources did not answer. Left for the next run. */
  readonly #unavailable = new Set<string>();

  constructor(work: Work) {
    this.#work = work;
    this.#versions = new CurrentVersions(work.data);
  }

  get #now(): Date {
    return this.#work.now?.() ?? new Date();
  }

  #log(line: string): void {
    this.#work.log?.(line);
  }

  /** Returns true while a batch is running, so that calling again later will help. */
  async advance(): Promise<boolean> {
    const { state, save } = this.#work;
    this.#forgetLostBatches();
    this.#markOutOfDate();
    await this.#collect();
    this.#addNewItems();
    await save();
    await this.#submit();
    return state.batches.some((batch) => batch.settled === null);
  }

  /** A run died while creating a batch. It may be running, so its price stays on the books. */
  #forgetLostBatches(): void {
    const { state } = this.#work;
    for (const batch of state.batches) {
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

  /** SPEC 4.6: a text is out of date when a statement it explains has been reworded. */
  #markOutOfDate(): void {
    const { data, state } = this.#work;
    const current = (ids: readonly string[]) => ids.every((id) => this.#versions.isCurrent(id));
    for (const row of data.explanations) {
      const live = row.state === 'ai_checked' || row.state === 'human_reviewed';
      if (live && !current(row.based_on_json)) {
        row.state = 'out_of_date';
        this.#log(`${row.id} is out of date.`);
      }
    }
    state.items = state.items.filter((item) => current(item.based_on));
  }

  async #collect(): Promise<void> {
    const { state, model } = this.#work;
    for (const batch of state.batches) {
      if (batch.settled !== null || batch.id === null) continue;
      const replies = await model.collect(batch.id);
      if (replies === null) continue;
      const usage = [...replies.values()].reduce(
        (sum, each) => addUsage(sum, each.usage),
        NO_USAGE,
      );
      batch.settled = { ...usage, usd: costOf(usage), at: this.#now.toISOString() };
      for (const item of state.items.filter((each) => each.batch_id === batch.id)) {
        const reply = replies.get(requestId(item)) ?? {
          json: null,
          reason: 'missing from the results',
          usage: NO_USAGE,
        };
        item.batch_id = null;
        item.usd += costOf(reply.usage);
        this.#receive(item, reply);
      }
      this.#log(`Batch ${batch.id} cost $${batch.settled.usd.toFixed(3)}.`);
    }
  }

  #receive(item: Item, reply: ModelReply): void {
    if (item.stage === 'draft') this.#receiveDraft(item, reply);
    else this.#receiveCheck(item, reply);
  }

  #receiveDraft(item: Item, reply: ModelReply): void {
    const draft = draftSchema.safeParse(reply.json);
    if (!draft.success) {
      this.#noAnswer(item, reply.reason ?? 'the draft has the wrong shape');
      return;
    }
    item.draft = draft.data;
    const statementIds = item.based_on.map((id) => id.slice(0, id.indexOf('.')));
    const problems = lintDraft(draft.data, item.entries, statementIds);
    // A draft that breaks a rule is sent back at once: checking it would cost as much as fixing it.
    if (problems.length > 0) this.#sendBack(item, problems);
    else Object.assign(item, { stage: 'check', retried: false, issues: [] });
  }

  #receiveCheck(item: Item, reply: ModelReply): void {
    const check = checkSchema.safeParse(reply.json);
    if (!check.success) {
      this.#noAnswer(item, reply.reason ?? 'the check has the wrong shape');
      return;
    }
    const { issues } = check.data;
    const remarks = issues.map(({ type, quote, reason }) => `${type}: "${quote}" ${reason}`);
    if (issues.some(isBlocking)) this.#sendBack(item, remarks);
    else this.#publish(item, remarks);
  }

  /** One more try for a reply that never came. */
  #noAnswer(item: Item, reason: string): void {
    this.#log(`${item.problem_id} ${item.stage}: ${reason}.`);
    if (item.retried) this.#drop(item, [reason]);
    else item.retried = true;
  }

  #sendBack(item: Item, issues: string[]): void {
    this.#log(`${item.problem_id} attempt ${item.attempt} has ${issues.length} problems.`);
    if (item.attempt >= MAX_ATTEMPTS) this.#drop(item, issues);
    else {
      const attempt = item.attempt + 1;
      Object.assign(item, { stage: 'draft', attempt, retried: false, issues });
    }
  }

  #drop(item: Item, reasons: string[]): void {
    keepOldText(this.#work.data, item.problem_id, item.based_on);
    const { state } = this.#work;
    const { problem_id, based_on, prompt_version, usd } = item;
    state.items = state.items.filter((each) => each !== item);
    state.dropped = state.dropped.filter((each) => each.problem_id !== problem_id);
    state.dropped.push({
      problem_id,
      based_on,
      prompt_version,
      usd,
      reasons,
      at: this.#now.toISOString(),
    });
    this.#log(`${problem_id} dropped. Its page will show no explanation.`);
  }

  #publish(item: Item, notes: string[]): void {
    const { data, state } = this.#work;
    const body = explanationBody.parse(item.draft);
    const earlier = data.explanations.filter(
      (row) => row.problem_id === item.problem_id && row.language === 'en',
    );
    const version = Math.max(0, ...earlier.map((row) => row.version)) + 1;
    const cited = new Set(citesOf(body));
    const row: Explanation = {
      id: `${item.problem_id}.en.v${version}`,
      problem_id: item.problem_id,
      language: 'en',
      version,
      body_json: body,
      citations_json: item.entries
        .filter((entry) => cited.has(entry.id))
        .map(({ id, title, url }) => ({ id, title, url })),
      based_on_json: item.based_on,
      state: 'ai_checked',
      model: MODEL,
      prompt_version: item.prompt_version,
      reviewer_id: null,
      created_at: this.#now.toISOString(),
    };
    data.explanations.push(row);
    state.items = state.items.filter((each) => each !== item);
    state.published.push({
      explanation_id: row.id,
      pack_sha256: item.pack_sha256 ?? '',
      entries: item.entries,
      attempt: item.attempt,
      usd: item.usd,
      notes,
    });
    this.#log(`${row.id} published.`);
  }

  #addNewItems(): void {
    const { data, state, extra } = this.#work;
    const limit = this.#work.limit ?? MAX_EXPLAINED;
    const chosen = selectProblems(data, state, this.#versions, extra, PROMPT_VERSION, limit);
    for (const { problem_id, based_on, reason } of chosen) {
      state.items.push({
        problem_id,
        based_on: [...based_on],
        prompt_version: PROMPT_VERSION,
        stage: 'draft',
        attempt: 1,
        retried: false,
        batch_id: null,
        draft: null,
        issues: [],
        pack_sha256: null,
        entries: [],
        usd: 0,
      });
      this.#log(`${problem_id} chosen: ${reason}.`);
    }
  }

  async #packFor(item: Item): Promise<Pack | null> {
    const { data, extra, reader } = this.#work;
    if (this.#unavailable.has(item.problem_id)) return null;
    const known = this.#packs.get(item.problem_id);
    if (known) return known;
    const problem = data.problems.find((row) => row.id === item.problem_id);
    if (!problem) throw new Error(`${item.problem_id} is not a problem`);
    try {
      const pack = await buildPack(problem, data, this.#versions, extra, reader);
      this.#packs.set(item.problem_id, pack);
      return pack;
    } catch (error) {
      if (!(error instanceof ReferenceUnavailable)) throw error;
      this.#unavailable.add(item.problem_id);
      this.#log(`${item.problem_id} waits for the next run. ${error.message}.`);
      return null;
    }
  }

  #requestFor(item: Item, pack: Pack): ModelRequest {
    const id = requestId(item);
    if (item.stage === 'check') {
      if (!item.draft) throw new Error(`${item.problem_id} has no draft to check`);
      return { id, stage: 'check', system: CHECK_PROMPT, user: checkRequest(pack, item.draft) };
    }
    const user = item.draft ? redraftRequest(pack, item.draft, item.issues) : draftRequest(pack);
    return { id, stage: 'draft', system: DRAFT_PROMPT, user };
  }

  async #submit(): Promise<void> {
    const { state, model, save } = this.#work;
    const cap = this.#work.capUsd ?? MONTHLY_CAP_USD;
    // Finish what is started before starting more.
    const waiting = state.items
      .filter((item) => item.batch_id === null)
      .sort((a, b) => progressOf(b) - progressOf(a));
    const requests: ModelRequest[] = [];
    const sent: Item[] = [];
    let reserved = 0;
    for (const item of waiting) {
      const pack = await this.#packFor(item);
      if (!pack) continue;
      const request = this.#requestFor(item, pack);
      const cost = worstCost(request.system + request.user);
      if (spentInMonth(state.batches, this.#now) + reserved + cost > cap) {
        this.#log(`The monthly limit of $${cap} is reached. The rest waits.`);
        break;
      }
      if (item.stage === 'draft') {
        item.pack_sha256 = pack.sha256;
        item.entries = pack.entries.map(({ text: _text, ...entry }) => entry);
      }
      reserved += cost;
      requests.push(request);
      sent.push(item);
    }
    if (requests.length === 0) return;

    const batch: ExplainState['batches'][number] = {
      id: null,
      submitted_at: this.#now.toISOString(),
      reserved_usd: reserved,
      settled: null,
    };
    state.batches.push(batch);
    await save();
    try {
      batch.id = await model.submit(requests);
    } catch (error) {
      if (error instanceof BatchRejected) {
        state.batches = state.batches.filter((each) => each !== batch);
        await save();
      }
      throw error;
    }
    for (const item of sent) item.batch_id = batch.id;
    await save();
    this.#log(`Batch ${batch.id}: ${requests.length} requests, at most $${reserved.toFixed(2)}.`);
  }
}

function requestId(item: Item): string {
  return `${item.problem_id}-${item.stage}-${item.attempt}`;
}

function progressOf(item: Item): number {
  return (item.attempt - 1) * 2 + (item.stage === 'check' ? 1 : 0);
}

function citesOf(body: Explanation['body_json']): string[] {
  return [
    body.one_line,
    ...body.what_is_asked,
    ...body.why_it_matters,
    ...body.real_world.text,
    ...body.parts.map((part) => part.plain),
  ].flatMap((each) => each.cites);
}

import { type Dataset, type Explanation, explanationBody } from '@whatssettled/core';
import { Batches, MISSING } from './batches.ts';
import { copiedFrom } from './copied.ts';
import { keepOldText } from './decide.ts';
import type { ExtraReading } from './extra-reading.ts';
import type { Notice } from './limits.ts';
import { lintDraft, mendDraft } from './lint.ts';
import type { BatchModel, ModelReply, ModelRequest } from './model.ts';
import { type Charge, MODEL, type Round, TYPICAL_USD, worstCost } from './money.ts';
import { buildPack, namedParts, type Pack, type PackReader, type Wording } from './pack.ts';
import {
  checkRequest,
  draftRequest,
  PROMPT_VERSIONS,
  promptsFor,
  redraftRequest,
} from './prompts.ts';
import { ReferenceUnavailable } from './references.ts';
import { anyDraftSchema, checkSchema, type Draft, isBlocking } from './schema.ts';
import {
  type BestQuestions,
  type Group,
  MAX_EXPLAINED,
  NO_BEST,
  type RecentWork,
  selectProblems,
} from './select.ts';
import type { ExplainState, Item } from './state.ts';
import { CurrentVersions } from './versions.ts';

/** The first draft and the two redrafts that SPEC 4.6 allows. */
const MAX_ATTEMPTS = 3;

export interface Work {
  readonly data: Dataset;
  readonly state: ExplainState;
  readonly extra: ExtraReading;
  readonly reader: PackReader;
  readonly model: BatchModel;
  /** Writes explanations and state to disk. Called before and after anything that costs money. */
  readonly save: () => Promise<void>;
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
  readonly limit?: number;
  /** Problems to explain right after the featured ones, best known first. */
  readonly wellKnown?: readonly string[];
  /** Those of `wellKnown` that belong to the long list, which has money of its own. */
  readonly more?: ReadonlySet<string>;
  /** What the weekly run explains, also with money of its own. */
  readonly recent?: RecentWork;
  /** Posed problems to start on now, most wanted first. */
  readonly posed?: readonly string[];
  /** The list of best-known questions, with money of its own. */
  readonly best?: BestQuestions;
  /** Approved money to use up before the monthly cap is touched. */
  readonly rounds?: Partial<Readonly<Record<Group, Round>>>;
  readonly capUsd?: number;
  /** What other work has spent or promised under the same cap. */
  readonly otherCharges?: () => readonly Charge[];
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

  readonly #batches: Batches;

  constructor(work: Work) {
    this.#work = work;
    this.#batches = new Batches({ ...work, batches: work.state.batches });
    this.#versions = new CurrentVersions(work.data);
  }

  get #now(): Date {
    return this.#work.now?.() ?? new Date();
  }

  #log(line: string): void {
    this.#work.log?.(line);
  }

  /** Limits that hold work back, and keys that failed. */
  get notices(): Notice[] {
    return this.#batches.notices;
  }

  /** Returns true while a batch is running, so that calling again later will help. */
  async advance(): Promise<boolean> {
    this.#batches.forgetLost();
    this.#markOutOfDate();
    await this.#batches.collect((id, replies) => this.#receiveAll(id, replies));
    this.#addNewItems();
    await this.#work.save();
    await this.#submit();
    return this.#batches.running;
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

  #receiveAll(batchId: string, replies: ReadonlyMap<string, ModelReply>): void {
    for (const item of this.#work.state.items.filter((each) => each.batch_id === batchId)) {
      const reply = replies.get(requestId(item)) ?? MISSING;
      item.batch_id = null;
      item.usd += reply.usd;
      this.#receive(item, reply);
    }
  }

  #receive(item: Item, reply: ModelReply): void {
    if (item.stage === 'draft') this.#receiveDraft(item, reply);
    else this.#receiveCheck(item, reply);
  }

  #receiveDraft(item: Item, reply: ModelReply): void {
    const draft = anyDraftSchema.safeParse(reply.json);
    if (!draft.success) {
      this.#noAnswer(item, reply.reason ?? 'the draft has the wrong shape');
      return;
    }
    item.draft = draft.data;
    const statementIds = item.based_on.map((id) => id.slice(0, id.indexOf('.')));
    const wording = this.#wordingOf(item);
    const named = namedParts(statementIds, wording);
    if (named.length === 0) draft.data.parts = [];
    const lint = (each: Draft) => lintDraft(each, item.entries, named, this.#isExact(item));
    let problems = lint(draft.data);
    // The first redraft may do better. After that, leaving a little out beats paying again.
    if (problems.length > 0 && item.attempt > 1) {
      const mended = mendDraft(draft.data);
      if (lint(mended).length === 0) {
        item.draft = mended;
        problems = [];
      }
    }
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
    const blocking = issues.filter(isBlocking);
    const onlyLine = blocking.every(({ type }) => type === 'unclear_question');
    const line = onlyLine && item.attempt >= MAX_ATTEMPTS ? this.#checkedLine(item) : null;
    if (blocking.length === 0) this.#publish(item, remarks);
    else if (line && item.draft) {
      item.draft = { ...item.draft, one_line: { ...item.draft.one_line, text: line } };
      this.#publish(item, remarks);
    } else this.#sendBack(item, remarks);
  }

  /** The question that its page shows now, which passed a check of its own. */
  #checkedLine({ problem_id, based_on }: Item): string | null {
    const row = this.#work.data.questions.find(
      (each) =>
        each.problem_id === problem_id && each.language === 'en' && each.state === 'ai_checked',
    );
    const isCurrent = row?.based_on_json.every((id) => based_on.includes(id));
    return row && isCurrent ? row.text : null;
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

  /** Nothing may repeat a wording that is not ours to copy. True when that ended the item. */
  #sendBackCopy(item: Item, pack: Pack): boolean {
    if (item.stage !== 'check' || !item.draft) return false;
    const { draft } = item;
    // An article is not ours to copy either, and a theorem's exact wording often comes from one.
    const kinds = pack.exact ? ['brief', 'reference'] : ['brief'];
    const source = pack.entries.filter(({ kind }) => kinds.includes(kind)).map(({ text }) => text);
    const texts = [
      ...(draft.exact_statement ?? []),
      ...draft.what_is_asked,
      ...draft.why_it_matters,
      ...draft.real_world.text,
    ];
    const copied = texts.flatMap(({ text }) => copiedFrom(source.join('\n'), text) ?? []);
    if (copied.length === 0) return false;
    this.#sendBack(
      item,
      copied.map(
        (run) => `The draft copies these words from the pack: "${run} ...". Say it your own way.`,
      ),
    );
    return !this.#work.state.items.includes(item);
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
    const {
      data,
      state,
      extra,
      limit = MAX_EXPLAINED,
      wellKnown,
      more,
      recent,
      posed,
      best,
    } = this.#work;
    const chosen = selectProblems(
      data,
      state,
      this.#versions,
      extra,
      PROMPT_VERSIONS,
      limit,
      wellKnown,
      more,
      recent,
      posed,
      best,
    );
    for (const { problem_id, based_on, wording, exact, reason } of chosen) {
      state.items.push({
        problem_id,
        based_on: [...based_on],
        prompt_version: promptsFor({ wording, exact }).version,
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

  #wordingOf(item: Item): Wording {
    if (this.#versions.isFormal(item.based_on)) return 'formal';
    return this.#versions.arePosed(item.based_on) ? 'posed' : 'words';
  }

  #isExact(item: Item): boolean {
    const { best = NO_BEST } = this.#work;
    return this.#wordingOf(item) === 'posed' || best.exact.has(item.problem_id);
  }

  async #packFor(item: Item): Promise<Pack | null> {
    const { data, extra, reader, best = NO_BEST } = this.#work;
    if (this.#unavailable.has(item.problem_id)) return null;
    const known = this.#packs.get(item.problem_id);
    if (known) return known;
    const problem = data.problems.find((row) => row.id === item.problem_id);
    if (!problem) throw new Error(`${item.problem_id} is not a problem`);
    try {
      const pack = await buildPack(
        problem,
        data,
        this.#versions,
        extra,
        reader,
        undefined,
        best.exact,
      );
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
    const prompts = promptsFor(pack);
    if (item.stage === 'check') {
      if (!item.draft) throw new Error(`${item.problem_id} has no draft to check`);
      return { id, stage: 'check', system: prompts.check, user: checkRequest(pack, item.draft) };
    }
    const user = item.draft ? redraftRequest(pack, item.draft, item.issues) : draftRequest(pack);
    const stage = pack.exact ? 'posed-draft' : 'draft';
    return { id, stage, system: prompts.draft, user };
  }

  async #submit(): Promise<void> {
    await this.#submitFor('formal');
    await this.#submitFor('words');
    await this.#submitFor('more');
    await this.#submitFor('posed');
    await this.#submitFor('best');
    await this.#submitFor('recent');
  }

  #hasText(problemId: string): boolean {
    return this.#work.data.explanations.some((row) => row.problem_id === problemId);
  }

  /** A new version of a text that was paid for once goes by its wording, like any other. */
  #groupOf(item: Item): Group {
    const { more, recent, wellKnown, best } = this.#work;
    const id = item.problem_id;
    if (this.#hasText(id)) return this.#wordingOf(item);
    if (best?.all.has(id)) return 'best';
    if (more?.has(id)) return 'more';
    if (this.#wordingOf(item) === 'posed') return 'posed';
    return recent?.all.has(id) && !wellKnown?.includes(id) ? 'recent' : this.#wordingOf(item);
  }

  /** Other approvals were one sum each, so only a text they already paid for may cost more. */
  #mayUseMonthlyMoney({ problem_id }: Item, group: Group): boolean {
    return group === 'formal' || this.#hasText(problem_id);
  }

  async #submitFor(group: Group): Promise<void> {
    // A recent problem that waited since last week comes after a more wanted one of today.
    const places = new Map([...(this.#work.recent?.all ?? [])].map((id, place) => [id, place]));
    const wanted = (item: Item) => (group === 'recent' ? (places.get(item.problem_id) ?? 0) : 0);
    // Finish what is started before starting more.
    const waiting = this.#work.state.items
      .filter((item) => item.batch_id === null && this.#groupOf(item) === group)
      .sort((a, b) => progressOf(b) - progressOf(a) || wanted(a) - wanted(b));
    const requests: ModelRequest[] = [];
    const sent: Item[] = [];
    let reserved = 0;
    let round = this.#work.rounds?.[group];
    for (const [place, item] of waiting.entries()) {
      const pack = await this.#packFor(item);
      if (!pack) continue;
      if (item.stage === 'draft' && saysNothing(pack)) {
        this.#drop(item, ['There is nothing to read that says what it states.']);
        continue;
      }
      if (this.#sendBackCopy(item, pack)) continue;
      const request = this.#requestFor(item, pack);
      const cost = worstCost(request.system + request.user);
      // The round pays until it cannot cover one request more, even with nothing running.
      if (round && requests.length === 0 && !this.#batches.running) {
        if (!this.#batches.hasRoomFor(cost, round)) round = undefined;
      }
      if (!round && !this.#mayUseMonthlyMoney(item, group)) {
        // Everything new in these groups needs the money that is gone.
        const all = ['recent', 'more', 'posed', 'best'].includes(group);
        this.#batches.hold(all ? waiting.length - place : 1, TYPICAL_USD.explanation);
        if (all) break;
        continue;
      }
      if (!this.#batches.hasRoomFor(reserved + cost, round)) {
        this.#batches.hold(waiting.length - requests.length, TYPICAL_USD.explanation);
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
    const onSent = (batchId: string) => {
      for (const item of sent) item.batch_id = batchId;
    };
    await this.#batches.send(requests, reserved, onSent, round);
  }
}

/** How an article begins that only lists what a name can mean. */
const LISTS_MEANINGS = /\b(?:may|can|might) (?:also )?refer to\b/iu;

/** Whether a pack has only the name of a problem that the text would have to state in full. */
function saysNothing({ exact, wording, entries }: Pack): boolean {
  if (!exact || wording !== 'words') return false;
  return entries.every(
    ({ kind, text }) =>
      kind === 'question' || (kind === 'reference' && LISTS_MEANINGS.test(text.slice(0, 300))),
  );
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
    ...(body.exact_statement ?? []),
    ...body.what_is_asked,
    ...body.why_it_matters,
    ...body.real_world.text,
    ...body.parts.map((part) => part.plain),
  ].flatMap((each) => each.cites);
}

import {
  answeredProblems,
  type Dataset,
  type Explanation,
  isByVolunteer,
  medicalProblems,
  type Outcome,
  shortHash,
} from '@whatssettled/core';
import { Batches, MISSING } from '../batches.ts';
import type { ExtraReading } from '../extra-reading.ts';
import type { Notice } from '../limits.ts';
import { lintOutcome } from '../lint.ts';
import type { BatchModel, ModelReply, ModelRequest, ModelSettings } from '../model.ts';
import { type Charge, TYPICAL_USD, worstCost } from '../money.ts';
import { buildPack, type Pack, type PackRoom } from '../pack.ts';
import { type ReferenceReader, ReferenceUnavailable } from '../references.ts';
import { CurrentVersions } from '../versions.ts';
import { evidenceFor, quoteProblems } from './evidence.ts';
import {
  OUTCOME_CHECK_PROMPT,
  OUTCOME_PROMPT,
  OUTCOME_PROMPT_VERSION,
  type OutcomeDraft,
  outcomeCheckSchema,
  outcomeDraftSchema,
} from './schema.ts';
import type { OutcomeItem, OutcomeState } from './state.ts';

const MAX_ATTEMPTS = 3;
const ROUND = 'recent';
const WRITER: ModelSettings = { model: 'claude-opus-5-6', effort: 'low', maxOutputTokens: 6_000 };
/** The answer often stands far down in an article, under the history of the question. */
const ROOM: PackRoom = { firstText: 40_000, otherText: 6_000, sourceFile: 6_000 };

export interface OutcomeWork {
  readonly data: Dataset;
  readonly state: OutcomeState;
  readonly extra: ExtraReading;
  readonly reader: ReferenceReader;
  readonly model: BatchModel;
  /** Writes answers and state to disk. Called before and after anything that costs money. */
  readonly save: () => Promise<void>;
  readonly otherCharges?: () => readonly Charge[];
  /** At most so many new problems in this run. */
  readonly limit?: number;
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
}

/**
 * Says what the answer is on pages of settled questions that have an explanation, which never
 * mentions it. One request writes, code compares the quotes with the texts, and another request
 * checks. Works like `Explainer`: each call to `advance` takes every step that can be taken now.
 */
export class OutcomeWriter {
  readonly #work: OutcomeWork;
  readonly #versions: CurrentVersions;
  readonly #batches: Batches;
  readonly #explanations: ReadonlyMap<string, Explanation>;
  readonly #answered: ReadonlySet<string>;
  readonly #sourceWords: ReadonlyMap<string, readonly string[]>;
  readonly #chosen: ReadonlySet<string>;
  readonly #packs = new Map<string, Pack>();
  /** Problems whose sources did not answer. Left for the next run. */
  readonly #unavailable = new Set<string>();

  constructor(work: OutcomeWork) {
    this.#work = work;
    this.#versions = new CurrentVersions(work.data);
    this.#batches = new Batches({ ...work, batches: work.state.batches });
    this.#explanations = liveExplanations(work.data);
    this.#answered = answeredProblems(work.data);
    this.#sourceWords = sourceWords(work.data);
    this.#chosen = new Set(this.candidates().slice(0, work.limit));
  }

  #log(line: string): void {
    this.#work.log?.(line);
  }

  /**
   * Settled problems with an explanation and no answer. A theorem comes last, because "it is
   * proved" tells a reader less than what caused something. Otherwise the order is random, and
   * always the same, so that a first small run is a fair sample.
   */
  candidates(): string[] {
    const { data, state } = this.#work;
    const medical = medicalProblems(data);
    const have = new Set([
      ...state.items.map((item) => item.problem_id),
      ...state.dropped
        .filter(
          (each) =>
            each.prompt_version === OUTCOME_PROMPT_VERSION &&
            each.explanation_id === this.#explanations.get(each.problem_id)?.id,
        )
        .map((each) => each.problem_id),
      ...data.outcomes
        .filter((row) => row.state === 'withdrawn' || this.#isCurrent(row))
        .map((row) => row.problem_id),
    ]);
    const proved = new Set(
      data.positions.filter((row) => row.value === 'proved').map((row) => row.statement_id),
    );
    const theorems = new Set(
      data.statements.filter((row) => proved.has(row.id)).map((row) => row.problem_id),
    );
    const rank = (id: string) => `${theorems.has(id) ? 1 : 0} ${shortHash(`outcome ${id}`)}`;
    return (
      [...this.#explanations.values()]
        // Thousands of them would use up the money for the answers that were approved.
        .filter((row) => !isByVolunteer(row))
        .map((row) => row.problem_id)
        .filter((id) => this.#answered.has(id) && !medical.has(id) && !have.has(id))
        .sort((a, b) => (rank(a) < rank(b) ? -1 : 1))
    );
  }

  #isCurrent(row: Pick<Outcome, 'problem_id' | 'explanation_id'>): boolean {
    return this.#explanations.get(row.problem_id)?.id === row.explanation_id;
  }

  /** Limits that hold work back, and keys that failed. */
  get notices(): Notice[] {
    return this.#batches.notices;
  }

  /** Returns true while a batch is running, so that calling again later will help. */
  async advance(): Promise<boolean> {
    const { data, state, save } = this.#work;
    this.#batches.forgetLost();
    for (const row of data.outcomes) {
      if (row.state === 'ai_checked' && !this.#isCurrent(row)) row.state = 'out_of_date';
    }
    const wanted = (item: OutcomeItem) =>
      this.#isCurrent(item) && this.#answered.has(item.problem_id);
    // An item in a running batch stays until its reply is in, or nobody would collect it.
    state.items = state.items.filter((item) => item.batch_id !== null || wanted(item));
    // Publishing needs to know what was cited, and an earlier run may have read the texts.
    for (const item of state.items.filter((each) => each.stage === 'outcome-check')) {
      await this.#packFor(item.problem_id);
    }
    await this.#batches.collect((batchId, replies) => {
      for (const item of state.items.filter((each) => each.batch_id === batchId)) {
        item.batch_id = null;
        this.#receive(item, replies.get(requestId(item)) ?? MISSING);
      }
    });
    const waiting = new Set(this.candidates());
    for (const problem_id of [...this.#chosen].filter((id) => waiting.has(id))) {
      const explanation = this.#explanations.get(problem_id);
      if (!explanation) continue;
      state.items.push({
        problem_id,
        explanation_id: explanation.id,
        based_on: [...explanation.based_on_json],
        prompt_version: OUTCOME_PROMPT_VERSION,
        stage: 'outcome',
        attempt: 1,
        retried: false,
        batch_id: null,
        draft: null,
        issues: [],
      });
    }
    await save();
    await this.#submit();
    return this.#batches.running;
  }

  #receive(item: OutcomeItem, reply: ModelReply): void {
    if (item.stage === 'outcome') {
      const draft = outcomeDraftSchema.safeParse(reply.json);
      if (!draft.success) this.#noAnswer(item, reply);
      else if (!draft.data.answered) this.#drop(item, ['the texts do not give the answer']);
      // The rules are checked with the texts at hand, just before the check is sent.
      else Object.assign(item, { stage: 'outcome-check', retried: false, draft: draft.data });
      return;
    }
    const check = outcomeCheckSchema.safeParse(reply.json);
    if (!check.success) this.#noAnswer(item, reply);
    else if (check.data.issues.length === 0) this.#publish(item);
    else
      this.#sendBack(
        item,
        check.data.issues.map(({ type, reason }) => `${type}: ${reason}`),
      );
  }

  /** One more try for a reply that never came. */
  #noAnswer(item: OutcomeItem, reply: ModelReply): void {
    if (item.retried) this.#drop(item, [reply.reason ?? 'the wrong shape']);
    else item.retried = true;
  }

  #sendBack(item: OutcomeItem, issues: string[]): void {
    if (item.attempt >= MAX_ATTEMPTS) this.#drop(item, issues);
    else {
      const attempt = item.attempt + 1;
      Object.assign(item, { stage: 'outcome', attempt, retried: false, issues });
    }
  }

  #finish(item: OutcomeItem): void {
    const { state } = this.#work;
    state.items = state.items.filter((each) => each !== item);
    state.dropped = state.dropped.filter((each) => each.problem_id !== item.problem_id);
  }

  #drop(item: OutcomeItem, reasons: string[]): void {
    this.#finish(item);
    const { problem_id, explanation_id, prompt_version } = item;
    this.#work.state.dropped.push({ problem_id, explanation_id, prompt_version, reasons });
    this.#log(`${problem_id} gets no answer: ${reasons.join(' | ')}`);
  }

  #publish(item: OutcomeItem): void {
    const { data } = this.#work;
    const pack = this.#packs.get(item.problem_id);
    const { answer } = item.draft ?? { answer: [] };
    const cited = new Set(answer.flatMap(({ cites }) => cites));
    // Its source did not answer this time. The check is asked for once more in the next run.
    if (!pack) return;
    this.#finish(item);
    data.outcomes = data.outcomes.filter((row) => row.problem_id !== item.problem_id);
    data.outcomes.push({
      problem_id: item.problem_id,
      explanation_id: item.explanation_id,
      body_json: answer.map(({ text, cites }) => ({ text: text.trim(), cites })),
      citations_json: pack.entries
        .filter(({ id }) => cited.has(id))
        .map(({ id, title, url }) => ({ id, title, url })),
      based_on_json: item.based_on,
      state: 'ai_checked',
      model: WRITER.model,
      prompt_version: item.prompt_version,
      created_at: (this.#work.now?.() ?? new Date()).toISOString(),
    });
  }

  async #packFor(id: string): Promise<Pack | null> {
    const known = this.#packs.get(id);
    if (known || this.#unavailable.has(id)) return known ?? null;
    const { data, extra, reader } = this.#work;
    const problem = data.problems.find((row) => row.id === id);
    if (!problem) throw new Error(`${id} is not a problem`);
    try {
      const pack = await buildPack(problem, data, this.#versions, extra, reader, ROOM);
      this.#packs.set(id, pack);
      return pack;
    } catch (error) {
      if (!(error instanceof ReferenceUnavailable)) throw error;
      this.#unavailable.add(id);
      this.#log(`${id} waits for the next run. ${error.message}.`);
      return null;
    }
  }

  async #requestFor(item: OutcomeItem): Promise<ModelRequest | null> {
    const pack = await this.#packFor(item.problem_id);
    if (!pack) return null;
    if (item.stage === 'outcome-check' && item.draft) {
      const problems = [
        ...lintOutcome(item.draft.answer, pack.entries),
        ...quoteProblems(pack, item.draft),
      ];
      if (problems.length > 0) this.#sendBack(item, problems);
      if (!this.#work.state.items.includes(item)) return null;
    }
    const context = this.#contextOf(item.problem_id);
    const checking = item.stage === 'outcome-check' && item.draft;
    return {
      id: requestId(item),
      stage: item.stage,
      settings: WRITER,
      system: checking ? OUTCOME_CHECK_PROMPT : OUTCOME_PROMPT,
      user: checking
        ? [
            context,
            `<evidence>\n${evidenceFor(pack, checking)}\n</evidence>`,
            draftText(checking),
            'Check the answer.',
          ].join('\n\n')
        : [
            context,
            `<pack>\n${pack.entries
              .map(
                ({ id, title, text }) =>
                  `<entry id="${id}" title=${JSON.stringify(title)}>\n${text}\n</entry>`,
              )
              .join('\n\n')}\n</pack>`,
            ...(item.draft
              ? [
                  `An earlier draft had problems:\n\n${draftText(item.draft)}`,
                  `<problems>\n${item.issues.map((issue) => `- ${issue}`).join('\n')}\n</problems>`,
                  'Write the answer again and fix every problem.',
                ]
              : ['Write the answer.']),
          ].join('\n\n'),
    };
  }

  #contextOf(id: string): string {
    const body = this.#explanations.get(id)?.body_json;
    if (!body) throw new Error(`${id} has no explanation`);
    const title = this.#work.data.problems.find((row) => row.id === id)?.title;
    return [
      `Title: ${title}`,
      `Question on the page: ${body.one_line.text}`,
      `<explanation>\n${body.what_is_asked.map(({ text }) => text).join('\n')}\n</explanation>`,
      `What the sources say about it:\n${(this.#sourceWords.get(id) ?? []).join('\n')}`,
    ].join('\n\n');
  }

  async #submit(): Promise<void> {
    const waiting = this.#work.state.items
      .filter((item) => item.batch_id === null)
      .sort((a, b) => progressOf(b) - progressOf(a));
    const requests: ModelRequest[] = [];
    const sent: OutcomeItem[] = [];
    let reserved = 0;
    for (const item of waiting) {
      const request = await this.#requestFor(item);
      if (!request) continue;
      const cost = worstCost(request.system + request.user, WRITER.model, WRITER.maxOutputTokens);
      if (!this.#batches.hasRoomFor(reserved + cost, ROUND)) {
        this.#batches.hold(waiting.length - requests.length, TYPICAL_USD.outcome);
        break;
      }
      reserved += cost;
      requests.push(request);
      sent.push(item);
    }
    const onSent = (batchId: string) => {
      for (const item of sent) item.batch_id = batchId;
    };
    await this.#batches.send(requests, reserved, onSent, ROUND);
  }
}

function draftText({ answer }: OutcomeDraft): string {
  return `<answer>\n${answer.map(({ text, cites }) => `${text} [${cites.join(', ')}]`).join('\n')}\n</answer>`;
}

/** The version of each English explanation that its page shows. */
function liveExplanations(data: Dataset): ReadonlyMap<string, Explanation> {
  const newest = new Map<string, Explanation>();
  for (const row of data.explanations) {
    const other = newest.get(row.problem_id);
    const live = row.state === 'ai_checked' || row.state === 'human_reviewed';
    if (live && row.language === 'en' && row.version > (other?.version ?? 0)) {
      newest.set(row.problem_id, row);
    }
  }
  return newest;
}

/** What each source calls the statements of a problem, in its own words. */
function sourceWords(data: Dataset): ReadonlyMap<string, readonly string[]> {
  const names = new Map(data.sources.map((row) => [row.id, row.name]));
  const statements = new Map(data.statements.map((row) => [row.id, row]));
  const words = new Map<string, string[]>();
  for (const { statement_id, source_id, value, original_word } of data.positions) {
    const statement = statements.get(statement_id);
    if (statement?.role !== 'main') continue;
    const line = `- ${names.get(source_id)} on "${statement.label}": "${original_word}" (${value})`;
    const list = words.get(statement.problem_id) ?? [];
    if (!list.includes(line)) words.set(statement.problem_id, [...list, line]);
  }
  return words;
}

function requestId({ problem_id, stage, attempt }: OutcomeItem): string {
  return `${problem_id}-${stage}-${attempt}`;
}

function progressOf(item: OutcomeItem): number {
  return (item.attempt - 1) * 2 + (item.stage === 'outcome-check' ? 1 : 0);
}

import type { Dataset, Question, StatementVersion } from '@whatssettled/core';
import type { ArticleReader } from '../article.ts';
import { Batches, MISSING } from '../batches.ts';
import type { Notice } from '../limits.ts';
import { lintQuestion } from '../lint.ts';
import type { BatchModel, ModelReply, ModelRequest, ModelSettings } from '../model.ts';
import { type Charge, type Round, TYPICAL_USD, worstCost } from '../money.ts';
import { type ReferenceReader, ReferenceUnavailable } from '../references.ts';
import { CurrentVersions } from '../versions.ts';
import { type AskedReader, askedByProblem, describeAsked } from './asked.ts';
import { describeNamed, type NamedProblem, namedByProblem } from './named.ts';
import { describePosed, type PosedReader, posedByProblem } from './posed.ts';
import {
  checkRequest,
  QUESTION_CHECK_PROMPT,
  QUESTION_PROMPT,
  QUESTION_PROMPT_VERSION,
  writeRequest,
} from './prompts.ts';
import { questionCheckSchema, questionDraftSchema } from './schema.ts';
import { listedProblems, type QuestionCandidate, selectQuestions } from './select.ts';
import type { QuestionItem, QuestionState } from './state.ts';
import { describeProblem, type Wording, wordingsByProblem } from './wording.ts';

const MAX_ATTEMPTS = 3;
/** Kept short, so that the state file does not grow with the number of problems. */
const MAX_WAITING = 500;

export const WRITER: ModelSettings = {
  model: 'claude-opus-5-6',
  effort: 'low',
  maxOutputTokens: 6_000,
};
export const CHECKER: ModelSettings = {
  model: 'claude-opus-5-6',
  effort: 'low',
  maxOutputTokens: 6_000,
};

/** What the writer and the checker read about a problem. */
export type QuestionReader = Pick<ReferenceReader, 'read' | 'readSourceFile'> &
  ArticleReader &
  AskedReader &
  PosedReader;

export interface QuestionWork {
  readonly data: Dataset;
  readonly state: QuestionState;
  readonly reader: QuestionReader;
  readonly model: BatchModel;
  /** Writes questions and state to disk. Called before and after anything that costs money. */
  readonly save: () => Promise<void>;
  readonly otherCharges?: () => readonly Charge[];
  readonly writer?: ModelSettings;
  /** Only these problems. Left out, every problem that needs a question. */
  readonly only?: readonly QuestionCandidate[];
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
  readonly capUsd?: number;
}

/**
 * Writes the one-line question of every problem that has no explanation. Works
 * like `Explainer`: each call to `advance` takes every step that can be taken
 * now, and any run can carry on from the last.
 */
export class QuestionWriter {
  readonly #work: QuestionWork;
  readonly #versions: CurrentVersions;
  readonly #wordings: ReadonlyMap<string, readonly Wording[]>;
  /** Those that we know only by name. */
  readonly #named: ReadonlyMap<string, NamedProblem>;
  /** Those that MathOverflow asks, whose text stays there. */
  readonly #asked: ReadonlyMap<string, StatementVersion>;
  /** Those that Left to Solve poses, whose text stays there too. */
  readonly #posed: ReadonlyMap<string, StatementVersion>;
  readonly #batches: Batches;
  readonly #listed: ReadonlyMap<string, Round | null>;
  readonly #names: (problemId: string) => { aliases: string[]; fields: string[] };
  /** Problems whose source did not answer. Left for the next run. */
  readonly #unavailable = new Set<string>();

  constructor(work: QuestionWork) {
    this.#work = work;
    this.#versions = new CurrentVersions(work.data);
    this.#wordings = wordingsByProblem(work.data, this.#versions);
    this.#named = namedByProblem(work.data, this.#versions);
    this.#asked = askedByProblem(work.data, this.#versions);
    this.#posed = posedByProblem(work.data, this.#versions);
    this.#listed = listedProblems(work.data);
    this.#batches = new Batches({ ...work, batches: work.state.batches });
    this.#names = namesOf(work.data);
  }

  get #now(): string {
    return (this.#work.now?.() ?? new Date()).toISOString();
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
    await this.#batches.collect((batchId, replies) => {
      for (const item of this.#work.state.items.filter((each) => each.batch_id === batchId)) {
        item.batch_id = null;
        this.#receive(item, replies.get(requestId(item)) ?? MISSING);
      }
    });
    this.#addItems();
    await this.#work.save();
    await this.#submit();
    return this.#batches.running;
  }

  /** The versions that a question about each problem rests on. */
  get basis(): ReadonlyMap<string, readonly string[]> {
    const basis = new Map<string, readonly string[]>();
    for (const [id, { version }] of this.#named) basis.set(id, [version.id]);
    for (const [id, version] of this.#asked) basis.set(id, [version.id]);
    for (const [id, version] of this.#posed) basis.set(id, [version.id]);
    // Last, so that a wording comes before a name.
    for (const [id, list] of this.#wordings) {
      basis.set(
        id,
        list.map((wording) => wording.version.id),
      );
    }
    return basis;
  }

  candidates(): QuestionCandidate[] {
    const { data, state, only } = this.#work;
    const chosen = selectQuestions(
      data,
      state,
      this.basis,
      this.#versions,
      QUESTION_PROMPT_VERSION,
    );
    if (!only) return chosen;
    const wanted = new Set(only.map((each) => each.problem_id));
    return chosen.filter((each) => wanted.has(each.problem_id));
  }

  /**
   * Puts every published question that an older prompt wrote through today's check,
   * without writing it again. One that fails is taken off the site and rewritten.
   */
  recheck(): number {
    const { data, state } = this.#work;
    const busy = new Set(state.items.map((item) => item.problem_id));
    const old = data.questions.filter(
      (row) =>
        row.state === 'ai_checked' &&
        row.prompt_version !== QUESTION_PROMPT_VERSION &&
        (this.#wordings.has(row.problem_id) ||
          this.#named.has(row.problem_id) ||
          this.#asked.has(row.problem_id) ||
          this.#posed.has(row.problem_id)) &&
        !busy.has(row.problem_id),
    );
    for (const row of old) {
      state.items.push({
        problem_id: row.problem_id,
        based_on: [...row.based_on_json],
        prompt_version: QUESTION_PROMPT_VERSION,
        stage: 'question-check',
        attempt: 1,
        retried: false,
        batch_id: null,
        draft: row.text,
        issues: [],
      });
    }
    return old.length;
  }

  /** The text the model gets about a problem, or null when its article does not exist. */
  async describe(problemId: string): Promise<string | null> {
    const problem = this.#work.data.problems.find((row) => row.id === problemId);
    const wordings = this.#wordings.get(problemId);
    const named = this.#named.get(problemId);
    const asked = this.#asked.get(problemId);
    const posed = this.#posed.get(problemId);
    const names = this.#names(problemId);
    const { reader } = this.#work;
    if (problem && wordings) return describeProblem(problem, wordings, names, reader);
    if (problem && named) return describeNamed(problem, named, names, reader);
    if (problem && asked) return describeAsked(problem, asked, names, reader);
    if (problem && posed) return describePosed(problem, posed, names, reader);
    throw new Error(`${problemId} has no wording to ask about`);
  }

  #markOutOfDate(): void {
    const { data, state } = this.#work;
    const current = (ids: readonly string[]) => ids.every((id) => this.#versions.isCurrent(id));
    for (const row of data.questions) {
      if (row.state === 'ai_checked' && !current(row.based_on_json)) row.state = 'out_of_date';
    }
    state.items = state.items.filter((item) => current(item.based_on));
  }

  #addItems(): void {
    const { items } = this.#work.state;
    const waiting = items.filter((item) => item.batch_id === null).length;
    const room = Math.max(0, MAX_WAITING - waiting);
    for (const { problem_id, based_on } of this.candidates().slice(0, room)) {
      items.push({
        problem_id,
        based_on: [...based_on],
        prompt_version: QUESTION_PROMPT_VERSION,
        stage: 'question',
        attempt: 1,
        retried: false,
        batch_id: null,
        draft: null,
        issues: [],
      });
    }
  }

  #receive(item: QuestionItem, reply: ModelReply): void {
    const schema = item.stage === 'question' ? questionDraftSchema : questionCheckSchema;
    const answer = schema.safeParse(reply.json);
    if (!answer.success) this.#noAnswer(item, reply.reason ?? 'the reply has the wrong shape');
    else if ('question' in answer.data) this.#receiveDraft(item, answer.data.question.trim());
    else {
      const issues = answer.data.issues.map(({ type, reason }) => `${type}: ${reason}`);
      if (issues.length > 0) {
        this.#takeDown(item);
        this.#sendBack(item, issues);
      } else this.#publish(item);
    }
  }

  /** The site must not go on showing a question that has now failed its check. */
  #takeDown(item: QuestionItem): void {
    const shown = this.#work.data.questions.find(
      (row) => row.problem_id === item.problem_id && row.text === item.draft,
    );
    if (shown) shown.state = 'withdrawn';
  }

  #receiveDraft(item: QuestionItem, question: string): void {
    if (question === '') {
      this.#drop(item, ['the wording does not say enough']);
      return;
    }
    item.draft = question;
    const problems = lintQuestion(question);
    if (problems.length > 0) this.#sendBack(item, problems);
    else Object.assign(item, { stage: 'question-check', retried: false, issues: [] });
  }

  /** One more try for a reply that never came. */
  #noAnswer(item: QuestionItem, reason: string): void {
    if (item.retried) this.#drop(item, [reason]);
    else item.retried = true;
  }

  #sendBack(item: QuestionItem, issues: string[]): void {
    if (item.attempt >= MAX_ATTEMPTS) this.#drop(item, issues);
    else {
      const attempt = item.attempt + 1;
      Object.assign(item, { stage: 'question', attempt, retried: false, issues });
    }
  }

  #finish(item: QuestionItem): Question | undefined {
    const { data, state } = this.#work;
    state.items = state.items.filter((each) => each !== item);
    state.dropped = state.dropped.filter((each) => each.problem_id !== item.problem_id);
    return data.questions.find(
      (row) => row.problem_id === item.problem_id && row.language === 'en',
    );
  }

  #drop(item: QuestionItem, reasons: string[]): void {
    const old = this.#finish(item);
    const { problem_id, based_on, prompt_version } = item;
    // After a rewrite that came to nothing, the old question is still right.
    if (old?.state === 'out_of_date' && sameIds(old.based_on_json, based_on)) {
      old.state = 'ai_checked';
    }
    this.#work.state.dropped.push({ problem_id, based_on, prompt_version, reasons, at: this.#now });
    this.#log(`${problem_id} dropped: ${reasons.join(' | ')}`);
  }

  #publish(item: QuestionItem): void {
    const old = this.#finish(item);
    const row: Question = {
      problem_id: item.problem_id,
      language: 'en',
      text: item.draft ?? '',
      based_on_json: item.based_on,
      state: 'ai_checked',
      model: (this.#work.writer ?? WRITER).model,
      prompt_version: item.prompt_version,
      created_at: this.#now,
    };
    if (old) Object.assign(old, row);
    else this.#work.data.questions.push(row);
  }

  async #requestFor(item: QuestionItem): Promise<ModelRequest | null> {
    if (this.#unavailable.has(item.problem_id)) return null;
    let description: string | null;
    try {
      description = await this.describe(item.problem_id);
    } catch (error) {
      if (!(error instanceof ReferenceUnavailable)) throw error;
      this.#unavailable.add(item.problem_id);
      this.#log(`${item.problem_id} waits for the next run. ${error.message}.`);
      return null;
    }
    if (description === null) {
      this.#drop(item, ['there is no text to read']);
      return null;
    }
    const checking = item.stage === 'question-check';
    return {
      id: requestId(item),
      stage: item.stage,
      settings: checking ? CHECKER : (this.#work.writer ?? WRITER),
      system: checking ? QUESTION_CHECK_PROMPT : QUESTION_PROMPT,
      user: checking
        ? checkRequest(description, item.draft ?? '')
        : writeRequest(description, item.draft, item.issues),
    };
  }

  async #submit(): Promise<void> {
    await this.#submitFor(undefined);
    await this.#submitFor('lists');
    await this.#submitFor('settled');
    await this.#submitFor('arxiv');
    await this.#submitFor('arxiv-rest');
    await this.#submitFor('mathoverflow');
    await this.#submitFor('left-to-solve');
  }

  /** One batch for the problems that this round pays for, or that the monthly cap covers. */
  async #submitFor(round: Round | undefined): Promise<void> {
    // Finish what is started before starting more.
    const waiting = this.#work.state.items
      .filter((item) => item.batch_id === null)
      .filter((item) => (this.#listed.get(item.problem_id) ?? undefined) === round)
      .sort((a, b) => progressOf(b) - progressOf(a));
    const requests: ModelRequest[] = [];
    const sent: QuestionItem[] = [];
    let reserved = 0;
    for (const item of waiting) {
      const request = await this.#requestFor(item);
      if (!request) continue;
      const { model, maxOutputTokens } = request.settings ?? WRITER;
      const cost = worstCost(request.system + request.user, model, maxOutputTokens);
      if (!this.#batches.hasRoomFor(reserved + cost, round)) {
        this.#batches.hold(waiting.length - requests.length, TYPICAL_USD.question);
        break;
      }
      reserved += cost;
      requests.push(request);
      sent.push(item);
    }
    await this.#batches.send(
      requests,
      reserved,
      (batchId) => {
        for (const item of sent) item.batch_id = batchId;
      },
      round,
    );
  }
}

function requestId(item: QuestionItem): string {
  return `${item.problem_id}-${item.stage}-${item.attempt}`;
}

function progressOf(item: QuestionItem): number {
  return (item.attempt - 1) * 2 + (item.stage === 'question-check' ? 1 : 0);
}

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

function namesOf(data: Dataset): (problemId: string) => { aliases: string[]; fields: string[] } {
  const names = new Map<string, { aliases: string[]; fields: string[] }>();
  const of = (id: string) => {
    const known = names.get(id) ?? { aliases: [], fields: [] };
    names.set(id, known);
    return known;
  };
  for (const { problem_id, alias, kind } of data.aliases) {
    if (kind === 'name' || kind === 'abbreviation') of(problem_id).aliases.push(alias);
  }
  const fieldNames = new Map(data.fields.map((row) => [row.id, row.name]));
  for (const { problem_id, field_id } of data.problem_fields) {
    of(problem_id).fields.push(fieldNames.get(field_id) ?? field_id);
  }
  return of;
}

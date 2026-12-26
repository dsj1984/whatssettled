import { type Dataset, medicalProblems, shortHash } from '@whatssettled/core';
import { z } from 'zod';
import { Batches, MISSING } from '../batches.ts';
import type { BatchModel, ModelReply, ModelRequest, ModelSettings } from '../model.ts';
import { type Charge, worstCost } from '../money.ts';
import { ReferenceUnavailable } from '../references.ts';
import { CurrentVersions } from '../versions.ts';
import type { Paper, PaperSearch } from './papers.ts';
import {
  ANSWERS_CHECK_PROMPT,
  ANSWERS_PROMPT,
  ANSWERS_PROMPT_VERSION,
  findingCheckSchema,
  findingSchema,
} from './schema.ts';
import type { AnswerItem, AnswerResult, AnswerState } from './state.ts';

export const READER: ModelSettings = {
  model: 'claude-opus-5-6',
  effort: 'low',
  maxOutputTokens: 4_000,
};
const ROUND = 'answers';
/** For a list that does not say when it was made. */
const DEFAULT_SINCE = 2018;

/** Lists of open questions that were copied once, outside mathematics. */
const QUESTION_LISTS: ReadonlySet<string> = new Set([
  'astronomy-questions',
  'biology-questions',
  'chemistry-questions',
  'computing-papers',
  'doe-key-questions',
  'earth-questions',
  'engineering-questions',
  'humanities-questions',
  'open-questions',
  'priority-lists',
  'uk-research-questions',
]);

const listed = z.object({
  doi: z.string().nullish(),
  paper: z.string().nullish(),
  report: z.string().nullish(),
  topic: z.string().nullish(),
  quote: z.string().nullish(),
  published: z.string().nullish(),
  year: z.string().nullish(),
});

interface OpenQuestion {
  readonly text: string;
  readonly since: number;
  /** The paper that asks it, which cannot answer it. */
  readonly doi: string | null;
  readonly description: string;
}

export interface AnswerWork {
  readonly data: Dataset;
  readonly state: AnswerState;
  readonly papers: PaperSearch;
  readonly model: BatchModel;
  /** Writes the state to disk. Called before and after anything that costs money. */
  readonly save: () => Promise<void>;
  readonly otherCharges?: () => readonly Charge[];
  /** How many questions this run may add. */
  readonly limit: number;
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
}

const plain = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Looks for published answers to open questions outside mathematics. A search finds papers
 * that are newer than the question, one model reads their abstracts, and a second reading
 * has to agree. It only writes down what it found: no page shows it.
 */
export class AnswerFinder {
  readonly #work: AnswerWork;
  readonly #batches: Batches;
  readonly #questions: ReadonlyMap<string, OpenQuestion>;
  readonly #chosen: ReadonlySet<string>;
  /** The search did not answer, which passes. Free use is paused when it is busy. */
  #searchIsDown = false;

  constructor(work: AnswerWork) {
    this.#work = work;
    this.#batches = new Batches({ ...work, batches: work.state.batches });
    this.#questions = this.#readQuestions();
    this.#chosen = new Set(this.candidates().slice(0, work.limit));
  }

  get #now(): Date {
    return this.#work.now?.() ?? new Date();
  }

  #readQuestions(): ReadonlyMap<string, OpenQuestion> {
    const { data } = this.#work;
    const versions = new CurrentVersions(data);
    const problems = new Map(data.problems.map((row) => [row.id, row]));
    const statements = new Map(data.statements.map((row) => [row.id, row]));
    const medical = medicalProblems(data);
    const questions = new Map<string, OpenQuestion>();
    for (const version of data.statement_versions) {
      const source = version.source_record_version_id?.split(':')[0] ?? '';
      if (!QUESTION_LISTS.has(source) || !versions.isCurrent(version.id)) continue;
      const statement = statements.get(version.statement_id);
      const problem = problems.get(statement?.problem_id ?? '');
      if (problem?.lifecycle !== 'active' || medical.has(problem.id)) continue;
      const record = versions.recordVersions.get(version.source_record_version_id ?? '');
      const from = listed.parse(record?.fields_json ?? {});
      const year = Number.parseInt(from.published ?? from.year ?? '', 10);
      const text = version.body ? `${problem.title}: ${version.body}` : problem.title;
      const list = from.paper ?? from.report;
      const lines = [
        `Question: ${text}`,
        from.topic && `Subject: ${from.topic}`,
        from.quote && `In the words of the list: ${from.quote}`,
        list && `Listed in: ${list}`,
        year && `Year: ${year}`,
      ];
      questions.set(problem.id, {
        text: from.topic ? `${from.topic}: ${text}` : text,
        since: year || DEFAULT_SINCE,
        doi: from.doi?.toLowerCase() ?? null,
        description: lines.filter(Boolean).join('\n'),
      });
    }
    return questions;
  }

  /** Questions that were not looked at yet, in an order that is random and always the same. */
  candidates(): string[] {
    const { items, results } = this.#work.state;
    const seen = new Set([...items, ...results].map((each) => each.problem_id));
    return [...this.#questions.keys()]
      .filter((id) => !seen.has(id))
      .map((id) => [shortHash(`answers ${id}`), id] as const)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([, id]) => id);
  }

  /** Returns true while a batch runs or the search is down, so that calling again will help. */
  async advance(): Promise<boolean> {
    const { state, save } = this.#work;
    this.#batches.forgetLost();
    await this.#batches.collect((batchId, replies) => {
      for (const item of state.items.filter((each) => each.batch_id === batchId)) {
        item.batch_id = null;
        this.#receive(item, replies.get(requestId(item)) ?? MISSING);
      }
    });
    const waiting = new Set(this.candidates());
    for (const problem_id of [...this.#chosen].filter((id) => waiting.has(id))) {
      state.items.push({
        problem_id,
        prompt_version: ANSWERS_PROMPT_VERSION,
        stage: 'answers',
        retried: false,
        batch_id: null,
        offered: [],
        verdict: null,
        finding: '',
        papers: [],
      });
    }
    await save();
    await this.#submit();
    return this.#batches.running || this.#searchIsDown;
  }

  #receive(item: AnswerItem, reply: ModelReply): void {
    if (item.stage === 'answers-check') {
      const check = findingCheckSchema.safeParse(reply.json);
      if (!check.success) this.#noAnswer(item, reply);
      else {
        const { verdict, reason } = check.data;
        // Where the two differ, the weaker claim counts.
        const agreed = verdict === 'answered' ? (item.verdict ?? 'partly') : verdict;
        this.#finish(item, agreed, reason);
      }
      return;
    }
    const answer = findingSchema.safeParse(reply.json);
    if (!answer.success) {
      this.#noAnswer(item, reply);
      return;
    }
    const { verdict, papers, finding } = answer.data;
    if (verdict === 'not_answered' || verdict === 'too_broad') {
      this.#finish(item, verdict, '');
      return;
    }
    item.finding = finding.trim();
    // The quotes are compared with the abstracts before the second reading.
    item.papers = papers.flatMap(({ number, quote }) => {
      const offered = item.offered[number - 1];
      return offered ? [{ ...offered, quote }] : [];
    });
    if (item.papers.length === 0) this.#finish(item, 'failed', 'it named no paper from the list');
    else Object.assign(item, { stage: 'answers-check', retried: false, verdict });
  }

  /** One more try for a reply that never came. */
  #noAnswer(item: AnswerItem, reply: ModelReply): void {
    if (item.retried) this.#finish(item, 'failed', reply.reason ?? 'the wrong shape');
    else item.retried = true;
  }

  #finish(item: AnswerItem, verdict: AnswerResult['verdict'], reason: string): void {
    const { state } = this.#work;
    state.items = state.items.filter((each) => each !== item);
    const { problem_id, prompt_version, finding, papers } = item;
    state.results.push({ problem_id, prompt_version, verdict, finding, papers, reason });
  }

  async #papersFor(item: AnswerItem, question: OpenQuestion): Promise<Paper[]> {
    if (item.stage === 'answers') {
      const now = this.#now.getUTCFullYear();
      const found = await this.#work.papers.search(
        question.text,
        Math.min(question.since, now),
        now,
      );
      return found.filter((paper) => paper.doi?.toLowerCase() !== question.doi || !paper.doi);
    }
    const read = await this.#work.papers.byId(item.papers.map((paper) => paper.id));
    return read.filter((paper) =>
      item.papers.some(
        ({ id, quote }) =>
          id === paper.id && plain(quote) !== '' && plain(paper.abstract).includes(plain(quote)),
      ),
    );
  }

  async #requestFor(item: AnswerItem): Promise<ModelRequest | null> {
    const question = this.#questions.get(item.problem_id);
    if (!question) return null;
    let papers: Paper[];
    try {
      papers = await this.#papersFor(item, question);
    } catch (error) {
      if (!(error instanceof ReferenceUnavailable)) throw error;
      this.#searchIsDown = true;
      this.#work.log?.(`${error.message}. The rest waits.`);
      return null;
    }
    const searching = item.stage === 'answers';
    if (papers.length === 0) {
      if (searching) this.#finish(item, 'not_answered', 'the search found no papers');
      else this.#finish(item, 'failed', 'the quotes are not in the abstracts');
      return null;
    }
    const named = papers.map(({ id, doi, title, year }) => ({ id, doi, title, year, quote: '' }));
    if (searching) item.offered = named;
    else item.papers = item.papers.filter(({ id }) => papers.some((paper) => paper.id === id));
    const list = papers.map(
      ({ title, year, abstract }, index) => `[${index + 1}] ${title} (${year})\n${abstract}`,
    );
    const claim = searching ? [] : [`The claim: ${item.finding}`];
    return {
      id: requestId(item),
      stage: item.stage,
      settings: READER,
      system: searching ? ANSWERS_PROMPT : ANSWERS_CHECK_PROMPT,
      user: [question.description, ...claim, ...list].join('\n\n'),
    };
  }

  async #submit(): Promise<void> {
    const requests: ModelRequest[] = [];
    const sent: AnswerItem[] = [];
    let reserved = 0;
    this.#searchIsDown = false;
    for (const item of this.#work.state.items.filter((each) => each.batch_id === null)) {
      const request = await this.#requestFor(item);
      if (this.#searchIsDown) break;
      if (!request) continue;
      const cost = worstCost(request.system + request.user, READER.model, READER.maxOutputTokens);
      if (!this.#batches.hasRoomFor(reserved + cost, ROUND)) break;
      reserved += cost;
      requests.push(request);
      sent.push(item);
    }
    const onSent = (batchId: string) => {
      for (const item of sent) item.batch_id = batchId;
    };
    await this.#batches.send(requests, reserved, onSent, ROUND);
    // Some were finished without a request.
    await this.#work.save();
  }
}

function requestId({ problem_id, stage }: AnswerItem): string {
  return `${problem_id}-${stage}`;
}

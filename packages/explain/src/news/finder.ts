import type Anthropic from '@anthropic-ai/sdk';
import { type Dataset, medicalProblems } from '@whatssettled/core';
import { Batches, MISSING } from '../batches.ts';
import type { BatchModel, ModelReply } from '../model.ts';
import type { Charge, ModelName } from '../money.ts';
import { CurrentVersions } from '../versions.ts';
import {
  NEWS_CHECK_PROMPT,
  NEWS_PROMPT,
  NEWS_PROMPT_VERSION,
  newsCheckSchema,
  newsReplySchema,
} from './schema.ts';
import type { NewsItem, NewsResult, NewsState } from './state.ts';

export const NEWS_ROUND = 'news-round';
const MAX_OUTPUT_TOKENS = 6_000;
/** Enough of a statement to know which question it is. */
const STATEMENT_LENGTH = 600;

interface Stage {
  readonly model: ModelName;
  readonly system: string;
  readonly tools: Anthropic.Messages.ToolUnion[];
  /**
   * What is set aside for one request. What a search brings back is not known beforehand,
   * so this is a cautious guess and not a maximum. That is why a first run is a small one.
   */
  readonly reservedUsd: number;
}

const STAGES: Record<NewsItem['stage'], Stage> = {
  news: {
    model: 'claude-sonnet-5-6',
    system: NEWS_PROMPT,
    tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 3 }],
    reservedUsd: 0.15,
  },
  'news-check': {
    model: 'claude-opus-5-6',
    system: NEWS_CHECK_PROMPT,
    tools: [
      {
        type: 'web_fetch_20260318',
        name: 'web_fetch',
        max_uses: 3,
        max_content_tokens: 12_000,
      },
      { type: 'web_search_20260318', name: 'web_search', max_uses: 1 },
    ],
    reservedUsd: 0.25,
  },
};

export interface NewsRequest {
  readonly id: string;
  readonly stage: NewsItem['stage'];
  readonly user: string;
}

/** Citations are always on for searches and do not go with a fixed shape, so none is asked for. */
export function toNewsRequest(request: NewsRequest): Anthropic.Messages.BatchCreateParams.Request {
  const { model, system, tools } = STAGES[request.stage];
  return {
    custom_id: request.id,
    params: {
      model,
      max_tokens: MAX_OUTPUT_TOKENS,
      system,
      tools,
      messages: [{ role: 'user', content: request.user }],
      output_config: { effort: 'medium' },
    },
  };
}

export interface NewsWork {
  readonly data: Dataset;
  readonly state: NewsState;
  readonly model: BatchModel<NewsRequest>;
  /** Writes the state to disk. Called before and after anything that costs money. */
  readonly save: () => Promise<void>;
  readonly otherCharges?: () => readonly Charge[];
  /**
   * The problems to look at. Those that have a result are left out, unless an earlier second
   * reader, with other rules, turned the news down.
   */
  readonly problems: readonly string[];
  /** The first day that counts, as 2026-12-27. */
  readonly since: string;
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
}

/**
 * Looks for major news on well-known questions. One model searches the web, and a second
 * opens the source. It only writes down what it found: no page shows it.
 */
export class NewsFinder {
  readonly #work: NewsWork;
  readonly #batches: Batches<NewsRequest>;
  readonly #questions: ReadonlyMap<string, string>;

  constructor(work: NewsWork) {
    this.#work = work;
    this.#batches = new Batches({ ...work, batches: work.state.batches });
    this.#questions = this.#readQuestions();
  }

  #readQuestions(): ReadonlyMap<string, string> {
    const { data, state } = this.#work;
    const medical = medicalProblems(data);
    const active = new Map(
      data.problems.filter((row) => row.lifecycle === 'active').map((row) => [row.id, row]),
    );
    const ids = [...new Set([...this.#work.problems, ...state.items.map((i) => i.problem_id)])];
    const versions = new CurrentVersions(data);
    const statements = new Map(data.statements.map((row) => [row.id, row.problem_id]));
    const wording = new Map<string, string>();
    for (const { id, statement_id, kind, body } of data.statement_versions) {
      const problem = statements.get(statement_id);
      if (!problem || wording.has(problem) || kind === 'formal' || !body) continue;
      if (versions.isCurrent(id)) wording.set(problem, body.slice(0, STATEMENT_LENGTH));
    }
    const explained = new Map(
      data.explanations
        .filter((row) => row.state !== 'draft' && row.state !== 'withdrawn')
        .map((row) => [row.problem_id, row.body_json.one_line.text]),
    );
    return new Map(
      ids.map((id) => {
        const problem = active.get(id);
        if (!problem) throw new Error(`There is no problem ${id}`);
        if (medical.has(id)) throw new Error(`${id} is about medicine, which gets no news`);
        const lines = [
          `Question: ${problem.title}`,
          explained.has(id) && `In plain words: ${explained.get(id)}`,
          wording.has(id) && `As its source puts it: ${wording.get(id)}`,
        ];
        return [id, lines.filter(Boolean).join('\n')];
      }),
    );
  }

  /** Returns true while a batch runs, so that calling again will help. */
  async advance(): Promise<boolean> {
    const { state, save, problems, since } = this.#work;
    this.#batches.forgetLost();
    await this.#batches.collect((batchId, replies) => {
      for (const item of state.items.filter((each) => each.batch_id === batchId)) {
        item.batch_id = null;
        this.#receive(item, replies.get(requestId(item)) ?? MISSING);
      }
    });
    const again = (result: NewsResult) =>
      problems.includes(result.problem_id) &&
      result.prompt_version !== NEWS_PROMPT_VERSION &&
      ['wrong', 'unread', 'failed'].includes(result.verdict);
    state.results = state.results.filter((each) => !again(each));
    const seen = new Set([...state.items, ...state.results].map((each) => each.problem_id));
    for (const problem_id of new Set(problems)) {
      if (seen.has(problem_id)) continue;
      state.items.push({
        problem_id,
        prompt_version: NEWS_PROMPT_VERSION,
        since,
        stage: 'news',
        retried: false,
        batch_id: null,
        found: null,
        usd: 0,
      });
    }
    await save();
    await this.#submit();
    return this.#batches.running;
  }

  #receive(item: NewsItem, reply: ModelReply): void {
    item.usd += reply.usd;
    if (item.stage === 'news-check') {
      const check = newsCheckSchema.safeParse(reply.json);
      if (!check.success) this.#noAnswer(item, reply);
      else {
        const { verdict, reason, line } = check.data;
        if (verdict === 'confirmed' && line) item.found = line;
        this.#finish(item, verdict, reason);
      }
      return;
    }
    const answer = newsReplySchema.safeParse(reply.json);
    if (!answer.success) this.#noAnswer(item, reply);
    else if (!answer.data.news) this.#finish(item, 'none', '');
    else {
      const { news: _, ...found } = answer.data;
      if (found.dated < item.since) this.#finish(item, 'none', `older: ${found.source_url}`);
      else Object.assign(item, { stage: 'news-check', retried: false, found });
    }
  }

  /** One more try for a reply that never came. */
  #noAnswer(item: NewsItem, reply: ModelReply): void {
    if (item.retried) this.#finish(item, 'failed', reply.reason ?? 'the wrong shape');
    else item.retried = true;
  }

  #finish(item: NewsItem, verdict: NewsResult['verdict'], reason: string): void {
    const { state } = this.#work;
    state.items = state.items.filter((each) => each !== item);
    const { problem_id, prompt_version, since, found, usd } = item;
    state.results.push({ problem_id, prompt_version, since, verdict, found, reason, usd });
  }

  async #submit(): Promise<void> {
    const sent: NewsItem[] = [];
    let reserved = 0;
    for (const item of this.#work.state.items.filter((each) => each.batch_id === null)) {
      const cost = STAGES[item.stage].reservedUsd;
      if (!this.#batches.hasRoomFor(reserved + cost, NEWS_ROUND)) break;
      reserved += cost;
      sent.push(item);
    }
    const requests = sent.map((item) => ({
      id: requestId(item),
      stage: item.stage,
      user: this.#userText(item),
    }));
    const onSent = (batchId: string) => {
      for (const item of sent) item.batch_id = batchId;
    };
    await this.#batches.send(requests, reserved, onSent, NEWS_ROUND);
  }

  #userText({ problem_id, since, found }: NewsItem): string {
    const line = found && [
      `The line: ${found.text}`,
      `Its date: ${found.dated}`,
      `Its source: ${found.source_title}, ${found.source_url}`,
    ];
    const today = (this.#work.now?.() ?? new Date()).toISOString().slice(0, 10);
    return [
      this.#questions.get(problem_id),
      `Today: ${today}`,
      `The first day that counts: ${since}`,
      ...(line ?? []),
    ].join('\n');
  }
}

function requestId({ problem_id, stage }: NewsItem): string {
  return `${problem_id}-${stage}`;
}

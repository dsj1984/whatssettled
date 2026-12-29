import type Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { type Dataset, medicalProblems } from '@whatssettled/core';
import { stands } from '@whatssettled/core/quotes';
import { Batches, MISSING } from '../batches.ts';
import { ExtraReading } from '../extra-reading.ts';
import type { BatchModel, ModelReply } from '../model.ts';
import { type Charge, type ModelName, worstCost } from '../money.ts';
import { buildPack, type PackReader, type PackRoom } from '../pack.ts';
import { isReadable, ReferenceUnavailable, wikipediaAddress } from '../references.ts';
import { CurrentVersions } from '../versions.ts';
import { evidenceOf, type ReadText } from './evidence.ts';
import {
  YEARS_PROMPT,
  YEARS_PROMPT_VERSION,
  YEARS_SEARCH_PROMPT,
  yearReplySchema,
} from './schema.ts';
import type { YearGuess, YearItem, YearState } from './state.ts';

const YEARS_ROUND = 'years';
export const READER: ModelName = 'claude-sonnet-5-6';
const MAX_OUTPUT_TOKENS = 4_000;
/**
 * What is set aside for one search. What it brings back is not known beforehand, so this is a
 * cautious guess and not a maximum. In the trial a search cost $0.07 on average.
 */
const SEARCH_RESERVED_USD = 0.12;
/** So that a guess that was too low shows before most of the money is gone. */
const SEARCHES_AT_ONCE = 100;
const ROOM: PackRoom = { firstText: 10_000, otherText: 4_000, sourceFile: 6_000 };
/**
 * One site forbids programs, ours would give the answer away, and the last is written by a
 * model, so it proves nothing.
 */
const CLOSED = ['erdosproblems.com', 'whatssettled.com', 'grokipedia.com'];

export interface YearRequest {
  readonly id: string;
  readonly stage: YearItem['stage'];
  readonly user: string;
}

export function toYearRequest(request: YearRequest): Anthropic.Messages.BatchCreateParams.Request {
  const shared = {
    model: READER,
    max_tokens: MAX_OUTPUT_TOKENS,
    messages: [{ role: 'user' as const, content: request.user }],
  };
  if (request.stage === 'years') {
    const { type, schema } = zodOutputFormat(yearReplySchema);
    return {
      custom_id: request.id,
      params: {
        ...shared,
        system: YEARS_PROMPT,
        output_config: { effort: 'low', format: { type, schema } },
      },
    };
  }
  return {
    custom_id: request.id,
    params: {
      ...shared,
      system: YEARS_SEARCH_PROMPT,
      // Searches always cite, which does not go with a fixed shape, so none is asked for.
      output_config: { effort: 'low' },
      tools: [
        {
          type: 'web_search_20260318',
          name: 'web_search',
          max_uses: 2,
          blocked_domains: CLOSED,
        },
        {
          type: 'web_fetch_20260318',
          name: 'web_fetch',
          max_uses: 2,
          max_content_tokens: 6_000,
          blocked_domains: CLOSED,
        },
      ],
    },
  };
}

export interface YearWork {
  readonly data: Dataset;
  readonly state: YearState;
  readonly model: BatchModel<YearRequest>;
  readonly reader: PackReader;
  /** The text of a page that a reply quotes, when the reply did not bring it along. */
  readonly readPage: (url: string) => Promise<string | null>;
  /** Writes the state to disk. Called before and after anything that costs money. */
  readonly save: () => Promise<void>;
  readonly otherCharges?: () => readonly Charge[];
  readonly problems: readonly string[];
  /** Those whose year we know. Our notes on them are left out, and years cut from the rest. */
  readonly blind: ReadonlySet<string>;
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
}

interface Material {
  readonly user: string;
  readonly texts: readonly ReadText[];
}

const withoutYears = (text: string) => text.replace(/\b(?:1\d{3}|20\d\d)\b/g, '[year]');

/** What our own texts cite, and the article that a list names beside a theorem. */
function linksFor(data: Dataset, versions: CurrentVersions) {
  const links = new Map<string, Set<string>>();
  const add = (problem: string | undefined, link: string) => {
    if (!problem || !isReadable(link)) return;
    links.set(problem, (links.get(problem) ?? new Set()).add(link));
  };
  const problemOf = new Map(data.statements.map((row) => [row.id, row.problem_id]));
  for (const { id, statement_id, source_record_version_id: record } of data.statement_versions) {
    if (!versions.isCurrent(id)) continue;
    const article = versions.recordVersions.get(record ?? '')?.fields_json.article;
    if (typeof article === 'string') add(problemOf.get(statement_id), wikipediaAddress(article));
  }
  for (const { problem_id, citations_json } of [...data.outcomes, ...data.explanations]) {
    for (const { url } of citations_json) add(problem_id, url);
  }
  return [...links].map(([problem_id, found]) => ({ problem_id, links: [...found] }));
}

/**
 * Finds the year in which a question was settled. One request reads what we have, and a second
 * searches the web when that does not state it. Code looks for every quote in its text, and
 * grades a guess by what was found. `guessesFrom` makes rows of the results.
 */
export class YearFinder {
  readonly #work: YearWork;
  readonly #batches: Batches<YearRequest>;
  readonly #versions: CurrentVersions;
  readonly #extra: ExtraReading;
  readonly #material = new Map<string, Material>();

  constructor(work: YearWork) {
    this.#work = work;
    this.#batches = new Batches({ ...work, batches: work.state.batches });
    this.#versions = new CurrentVersions(work.data);
    this.#extra = new ExtraReading([], work.data, linksFor(work.data, this.#versions));
    const active = new Set(
      work.data.problems.filter((row) => row.lifecycle === 'active').map((row) => row.id),
    );
    const medical = medicalProblems(work.data);
    for (const id of work.problems) {
      if (!active.has(id)) throw new Error(`There is no problem ${id}`);
      if (medical.has(id)) throw new Error(`${id} is about medicine, which gets no AI work`);
    }
  }

  /** Returns true while a batch runs, so that calling again will help. */
  async advance(): Promise<boolean> {
    const { state, save, problems, blind } = this.#work;
    this.#batches.forgetLost();
    const arrived: [YearItem, ModelReply][] = [];
    await this.#batches.collect((batchId, replies) => {
      for (const item of state.items.filter((each) => each.batch_id === batchId)) {
        item.batch_id = null;
        arrived.push([item, replies.get(requestId(item)) ?? MISSING]);
      }
    });
    for (const [item, reply] of arrived) await this.#receive(item, reply);
    const seen = new Set([...state.items, ...state.results].map((each) => each.problem_id));
    for (const problem_id of new Set(problems)) {
      if (seen.has(problem_id)) continue;
      state.items.push({
        problem_id,
        prompt_version: YEARS_PROMPT_VERSION,
        blind: blind.has(problem_id),
        stage: 'years',
        retried: false,
        batch_id: null,
        guesses: [],
        usd: 0,
      });
    }
    await save();
    await this.#submit();
    return this.#batches.running;
  }

  async #receive(item: YearItem, reply: ModelReply): Promise<void> {
    item.usd += reply.usd;
    const answer = yearReplySchema.safeParse(reply.json);
    if (!answer.success) {
      // One more try for a reply that never came.
      if (item.retried) this.#finish(item, reply.reason ?? 'the wrong shape');
      else item.retried = true;
      return;
    }
    const { texts } = await this.#materialFor(item);
    const quotes: YearGuess['quotes'] = [];
    for (const { url, quote } of answer.data.quotes) {
      quotes.push({ url, quote, confirmed: await this.#confirms(url, quote, texts, reply) });
    }
    const evidence = evidenceOf(answer.data, quotes);
    item.guesses.push({ ...answer.data, quotes, evidence, stage: item.stage });
    if (item.stage === 'years' && evidence !== 'stated' && evidence !== 'two_sources') {
      Object.assign(item, { stage: 'years-search', retried: false });
    } else this.#finish(item, '');
  }

  async #confirms(
    url: string,
    quote: string,
    held: readonly ReadText[],
    { read = [] }: ModelReply,
  ): Promise<boolean> {
    const known = [...held, ...read].filter((each) => each.url === url);
    if (known.some(({ text }) => stands(quote, text))) return true;
    if (held.some((each) => each.url === url)) return false;
    const page = await this.#work.readPage(url);
    return page !== null && stands(quote, page);
  }

  #finish(item: YearItem, failed: string): void {
    const { state } = this.#work;
    state.items = state.items.filter((each) => each !== item);
    const { problem_id, prompt_version, blind, guesses, usd } = item;
    state.results.push({ problem_id, prompt_version, blind, guesses, failed, usd });
  }

  async #materialFor({ problem_id, blind }: YearItem): Promise<Material> {
    const known = this.#material.get(problem_id);
    if (known) return known;
    const { data, reader } = this.#work;
    const problem = data.problems.find((row) => row.id === problem_id);
    if (!problem) throw new Error(`There is no problem ${problem_id}`);
    const pack = await buildPack(problem, data, this.#versions, this.#extra, reader, ROOM);
    const wording = pack.parts.flatMap(({ version }) => version.body ?? []).join('\n');
    const outcome = data.outcomes.find(
      (row) => row.problem_id === problem_id && row.state === 'ai_checked',
    );
    const texts = pack.entries
      .filter(({ kind }) => !blind || kind === 'reference')
      .map(({ url, text }) => ({ url, text }));
    if (outcome && !blind) {
      const text = outcome.body_json.map((each) => each.text).join('\n');
      texts.push({ url: `note:${problem_id}`, text });
    }
    const about = [
      `Question: ${problem.title}`,
      ...(pack.names.length > 0 ? [`Also called: ${pack.names.join('; ')}`] : []),
      ...(blind ? [`As its source puts it: ${wording.slice(0, ROOM.sourceFile)}`] : []),
    ].join('\n');
    const user = [
      blind ? withoutYears(about) : about,
      ...texts.map(({ url, text }) => `<text url=${JSON.stringify(url)}>\n${text}\n</text>`),
    ].join('\n\n');
    const material = { user, texts };
    this.#material.set(problem_id, material);
    return material;
  }

  async #submit(): Promise<void> {
    const requests: YearRequest[] = [];
    const sent: YearItem[] = [];
    let reserved = 0;
    // One batch of searches at a time shows what they cost before the next is sent.
    if (this.#batches.running) return;
    const waiting = this.#work.state.items.filter((each) => each.batch_id === null);
    // Reading what we have costs a tenth of a search, so all of it goes first.
    const readingFirst = [
      ...waiting.filter((each) => each.stage === 'years'),
      ...waiting.filter((each) => each.stage === 'years-search'),
    ];
    for (const item of readingFirst) {
      const searching = item.stage === 'years-search';
      const isMixed = requests[0]?.stage === 'years';
      if (searching && (isMixed || requests.length === SEARCHES_AT_ONCE)) break;
      let user: string;
      try {
        ({ user } = await this.#materialFor(item));
      } catch (error) {
        if (!(error instanceof ReferenceUnavailable)) throw error;
        this.#work.log?.(`${error.message}. ${item.problem_id} waits.`);
        continue;
      }
      const cost = searching
        ? SEARCH_RESERVED_USD
        : worstCost(YEARS_PROMPT + user, READER, MAX_OUTPUT_TOKENS);
      if (!this.#batches.hasRoomFor(reserved + cost, YEARS_ROUND)) break;
      reserved += cost;
      requests.push({ id: requestId(item), stage: item.stage, user });
      sent.push(item);
    }
    const onSent = (batchId: string) => {
      for (const item of sent) item.batch_id = batchId;
    };
    await this.#batches.send(requests, reserved, onSent, YEARS_ROUND);
  }
}

function requestId({ problem_id, stage }: YearItem): string {
  return `${problem_id}-${stage}`;
}

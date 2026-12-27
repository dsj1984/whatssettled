import { type Dataset, shortHash } from '@whatssettled/core';
import {
  Batches,
  type BatchModel,
  type Charge,
  MISSING,
  READING_CAP_USD,
  worstCost,
} from '@whatssettled/explain';
import type { GitHub, Repository } from './github.ts';
import {
  JUDGE_MAX_OUTPUT,
  JUDGE_MODEL,
  JUDGE_PROMPT,
  type JudgeRequest,
  judgementSchema,
} from './judge.ts';
import type { JudgedCandidate, ScoutState } from './state.ts';

const DAY_MS = 24 * 60 * 60_000;
const SEARCH_EVERY_DAYS = 30;
/** After this long a repository can have become something else. */
const JUDGE_AGAIN_DAYS = 365;
/** Judged in one round, which costs about 20 cents. */
const MAX_JUDGED = 20;
const PER_QUERY = 20;
/** Fewer links than this are chance. */
const MIN_LINKS = 3;

/** Mathematics first, then the fields that SPEC 4.11 plans next. */
const QUERIES = [
  'erdos problems',
  'open problems mathematics',
  'open conjectures',
  'open problems lean',
  'unsolved problems',
  'open problems physics',
  'open problems computer science',
  'replication database',
];

/** Repositories that a source of ours is made from, so that they are not proposed again. */
const READ_ALREADY = ['google-deepmind/formal-conjectures', 'openai/math', 'teorth/erdosproblems'];

export interface ScoutOptions {
  readonly data: Pick<Dataset, 'sources' | 'claims' | 'evidence' | 'positions' | 'assertions'>;
  readonly state: ScoutState;
  readonly github: Pick<GitHub, 'search' | 'repository' | 'describe'>;
  readonly model: BatchModel<JudgeRequest>;
  readonly save: () => Promise<void>;
  /** What the paper reader spent. Both stay under one limit. */
  readonly otherCharges: () => readonly Charge[];
  /** What the writing jobs spent. The keys pay for both. */
  readonly writing: () => readonly Charge[];
  readonly log?: (line: string) => void;
  readonly now?: () => Date;
}

/** How many of our records link to each repository on GitHub. */
export function linkedRepositories(data: ScoutOptions['data']): Map<string, number> {
  const counts = new Map<string, number>();
  const urls = [
    ...data.claims.map((row) => row.source_url),
    ...data.evidence.map((row) => row.url),
    ...data.positions.map((row) => row.source_url),
    ...data.assertions.map((row) => row.source_url),
  ];
  for (const url of urls) {
    const name = /^https:\/\/(?:github|raw\.githubusercontent)\.com\/([\w.-]+\/[\w.-]+)/.exec(
      url ?? '',
    )?.[1];
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return counts;
}

/**
 * Looks once a month for repositories that could become a source, and has a
 * model fill in a scorecard for each. It proposes and adds nothing by itself.
 */
export class Scout {
  readonly #options: ScoutOptions;
  readonly #batches: Batches<JudgeRequest>;

  constructor(options: ScoutOptions) {
    this.#options = options;
    this.#batches = new Batches({
      ...options,
      batches: options.state.batches,
      capUsd: READING_CAP_USD,
    });
  }

  get #now(): Date {
    return this.#options.now?.() ?? new Date();
  }

  /** Takes in the answers that have come. Returns how many candidates they judge. */
  async collect(): Promise<number> {
    const { state, save } = this.#options;
    const done: JudgedCandidate[] = [];
    this.#batches.forgetLost();
    await this.#batches.collect((batchId, replies) => {
      const answered = state.waiting.filter((each) => each.batch_id === batchId);
      state.waiting = state.waiting.filter((each) => each.batch_id !== batchId);
      for (const { about, batch_id, ...candidate } of answered) {
        const reply = replies.get(shortHash(candidate.repository)) ?? MISSING;
        const judgement = judgementSchema.safeParse(reply.json).data ?? null;
        done.push({
          ...candidate,
          judged_on: this.#now.toISOString().slice(0, 10),
          judgement,
          reported: false,
        });
      }
    });
    const names = new Set(done.map((each) => each.repository));
    state.judged = [...state.judged.filter((each) => !names.has(each.repository)), ...done];
    await save();
    return done.length;
  }

  /** Searches when a month has passed. Returns how many new candidates it found. */
  async search(): Promise<number> {
    const { data, state, github, save, log } = this.#options;
    const daysSince = (date: string) => (this.#now.getTime() - Date.parse(date)) / DAY_MS;
    if (state.searched_at && daysSince(state.searched_at) < SEARCH_EVERY_DAYS) return 0;

    const links = linkedRepositories(data);
    const linksTo = (name: string) =>
      [...links].reduce((sum, [each, n]) => (sameName(each, name) ? sum + n : sum), 0);
    const known = [
      ...READ_ALREADY,
      ...state.waiting.map((each) => each.repository),
      ...state.judged
        .filter((each) => daysSince(each.judged_on) < JUDGE_AGAIN_DAYS)
        .map((each) => each.repository),
    ];
    const found = new Map<string, Repository>();
    const consider = (repository: Repository | null) => {
      if (
        !repository ||
        repository.archived ||
        repository.fork ||
        daysSince(repository.pushed_at) > 365
      )
        return;
      const { full_name } = repository;
      if (!known.some((name) => sameName(name, full_name))) found.set(full_name, repository);
    };

    const oftenLinked = [...links].filter(([, n]) => n >= MIN_LINKS).sort(([, a], [, b]) => b - a);
    for (const [name] of oftenLinked.slice(0, PER_QUERY)) consider(await github.repository(name));
    const ranked: Repository[][] = [[...found.values()]];
    const since = new Date(this.#now.getTime() - 365 * DAY_MS).toISOString().slice(0, 10);
    for (const query of QUERIES) {
      const before = new Set(found.keys());
      const filter = `in:name,description pushed:>${since} stars:>4`;
      for (const each of await github.search(`${query} ${filter}`, PER_QUERY)) consider(each);
      ranked.push([...found.values()].filter((each) => !before.has(each.full_name)));
    }

    // One of each list in turn, so that a field with many repositories leaves room for the others.
    const chosen: Repository[] = [];
    for (let place = 0; ranked.some((list) => place < list.length); place += 1) {
      for (const list of ranked) if (list[place]) chosen.push(list[place] as Repository);
    }
    for (const repository of chosen.slice(0, MAX_JUDGED)) {
      state.waiting.push({
        repository: repository.full_name,
        stars: repository.stargazers_count,
        license: licenseOf(repository),
        changed_on: repository.pushed_at.slice(0, 10),
        links: linksTo(repository.full_name),
        about: await github.describe(repository),
        batch_id: null,
      });
    }
    state.searched_at = this.#now.toISOString();
    log?.(
      `${found.size} new repositories found, ${Math.min(found.size, MAX_JUDGED)} to be judged.`,
    );
    await save();
    return Math.min(found.size, MAX_JUDGED);
  }

  /** Sends what waits to be judged, as far as the monthly limit allows. */
  async send(): Promise<number> {
    const { data, state } = this.#options;
    const sources = data.sources.map((row) => `- ${row.name}: ${row.home_url}`).join('\n');
    const requests: JudgeRequest[] = [];
    const sent: string[] = [];
    let reserved = 0;
    for (const { repository, about, batch_id } of state.waiting) {
      if (batch_id !== null) continue;
      const user = `<read_already>\n${sources}\n</read_already>\n\n<repository>\nName: ${repository}\n\n${about}\n</repository>`;
      const cost = worstCost(JUDGE_PROMPT + user, JUDGE_MODEL, JUDGE_MAX_OUTPUT);
      if (!this.#batches.hasRoomFor(reserved + cost)) break;
      reserved += cost;
      requests.push({ id: shortHash(repository), user });
      sent.push(repository);
    }
    await this.#batches.send(requests, reserved, (batchId) => {
      for (const each of state.waiting) {
        if (sent.includes(each.repository)) each.batch_id = batchId;
      }
    });
    return requests.length;
  }
}

function sameName(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** GitHub says NOASSERTION for a license it does not know. */
function licenseOf({ license }: Repository): string | null {
  const id = license?.spdx_id ?? null;
  return id === 'NOASSERTION' ? null : id;
}

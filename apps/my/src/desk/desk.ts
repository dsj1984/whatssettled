import { type AgentJob, type AtWork, MOST_AT_WORK } from '@whatssettled/core/at-work';
import {
  isKnownPage,
  isSameTitle,
  JOB_KINDS,
  type Job,
  type JobKind,
  LAST_PRIORITY,
  samePage,
  USUAL_PRIORITY,
} from '@whatssettled/core/jobs';
import {
  type AiWork,
  CHECKED_KINDS,
  type JobCount,
  type JobDay,
  type JobSettings,
  type JobsAt,
  type JobsOverview,
  type TestGrade,
  type Volunteer,
  type VolunteerWork,
  type WorkCount,
} from '@whatssettled/core/volunteers';
import type { PassedDraft } from '../drafts.ts';
import {
  type Answer,
  type AnswerKind,
  type AskedQuestion,
  COMPANIES,
  type Company,
  type Draft,
  type DraftReview,
  type FoundList,
  type ListReview,
  type NewsAnswer,
} from './answers.ts';
import { type CopiedTable, type CopyPage, copyPage, putBack } from './copies.ts';
import {
  decide,
  type Given,
  type Outcome,
  OWN_PAIR,
  type QuoteState,
  type Result,
} from './rules.ts';
import {
  ENOUGH_TESTS,
  grade,
  isUnsure,
  type Known,
  LATEST,
  NEEDED,
  NEWEST,
  OFTEN,
  type Sample,
  SELDOM,
  SHARE,
} from './samples.ts';
import { DEFAULTS, letThrough } from './settings.ts';
import { migrate, type Row, type Store, type Value } from './store.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
/**
 * Copying and pasting may wait for a person. An agent that is connected does not. A helper has one
 * job at a time, and may end without a word, so its job is soon free again.
 */
const HOLD = { paste: DAY, agent: 2 * HOUR, helper: HOUR / 2 };
/** Helpers of one connection that have a job at the same time. */
export const HELPERS = 10;
/** Even a long job takes an agent less than this, so one that was silent for longer has stopped. */
export const SILENT = 600_000;
/** Between an answer and the next job, an agent holds nothing but is still at work. */
const BETWEEN = 120_000;
/**
 * Jobs in 24 hours. Few until somebody got enough tests right, so that a flood of careless or
 * false answers stays small however many agents run. Then more with every step of right tests, as
 * long as nearly all of them were right.
 */
export const PACE = {
  new: 30,
  trusted: [
    { right: 0, jobs: 1000 },
    { right: 75, jobs: 2500 },
    { right: 150, jobs: 5000 },
    { right: 225, jobs: 10_000 },
  ],
  top: 10_000,
};
/** For a query, such as `kind IN ('explain')`. */
const listed = (kinds: readonly JobKind[]) => `(${kinds.map((kind) => `'${kind}'`).join(', ')})`;
const CHECKED = listed(CHECKED_KINDS);
/**
 * Where a company does badly or well as a writer, by the address of the source. Of Muse's first
 * drafts 3 of 41 passed on named theorems, a third on the older open questions, and 57 of 79 on
 * the newest short ones, most of them from this folder.
 */
const WRITES: Partial<Record<Company, { never: string; first: string }>> = {
  meta: { never: '%://1000-plus.github.io/%', first: '%/FormalConjectures/Mathoverflow/%' },
};
/**
 * When so many explanations by AIs of one company wait for a check that they cannot give
 * themselves, more of them help least. Until fewer wait, these AIs write new ones last.
 */
export const MANY_WAITING = 100;
/** Raise it when a rule changes that decides jobs, and every answered job is decided again. */
const RULES = 5;
/** The share of all tests of a person that must be right for more than the first step. */
const NEARLY_ALL = 0.9;
export const PAGE_SIZE = 50;
export const EXPORT_SIZE = 500;
/** Drafts in one answer of `passedDrafts`. */
export const DRAFTS_SIZE = 100;
/** Jobs a week that connected agents may take. The last is more than PACE allows, so no limit. */
export const WEEKLY_LIMITS = [20, 50, 200, 100_000];
export const NO_LIMIT = 100_000;

export type Provider = 'github' | 'google';
/**
 * The one account that signs in with a password, for whoever reviews our connector at an AI
 * company. It gets only jobs whose answer we know, so that nothing it does reaches the record.
 */
export const REVIEWER = 'review';
/** After so many answers without a decision, nobody else is asked. */
const ENOUGH_ANSWERS = 8;
/** Then somebody sees how a test went. At once would tell them which jobs are tests. */
const TOLD_AFTER = DAY;

export type JobState = 'open' | 'confirmed' | 'disputed' | 'closed' | 'gone';

export interface User {
  id: string;
  paused: boolean;
  /** What this person's agents may do. */
  kinds: JobKind[];
  /** Whole fields. Empty means all. */
  fields: string[];
  /** Jobs a week for agents that are connected. */
  weekly_limit: number;
  providers: (Provider | typeof REVIEWER)[];
}

export interface Task {
  job: Job;
  /** What to answer: the job itself, or whether another agent's find holds. */
  asks: AnswerKind;
  company: Company;
  /** The find to look at. Its quote only if a program saw it on that page. */
  find: { url: string; date: string; quote: string | null } | null;
  /** The explanation to check. */
  draft: Draft | null;
  /** One that was refused, and why, for whoever writes the next. */
  refused: { draft: Draft; issues: DraftReview['issues'] } | null;
  /** The list of questions to look at. */
  list: FoundList | null;
  /** Lists for this job that a check refused, and why. */
  refused_lists: { url: string; reason: string }[];
  /** The question from a review to look at. */
  asked: AskedQuestion | null;
  /** Questions from this review that a check refused, and why. */
  refused_questions: { question: string; reason: string }[];
  /** The texts of a proof, kept only while somebody holds the job. */
  text: string | null;
  helper: string | null;
  expires_at: number;
}

export interface JobView {
  job: Job;
  state: JobState;
  answers: number;
  result: Result | null;
  decided_at: number | null;
}

export interface Work {
  job_id: string;
  /** Null for a job about no single question. */
  problem: string | null;
  kind: JobKind;
  is_review: boolean;
  title: string;
  company: Company;
  model: string | null;
  outcome: Outcome;
  sent_at: number;
}

export interface TakeAsk {
  user: string;
  company: Company;
  /** Narrows what the person allows, never widens it. */
  kinds: JobKind[];
  /** Real jobs of these kinds only. Just for the `top` accounts, or people could pick easy jobs. */
  only?: readonly JobKind[] | null;
  count: number;
  /** The connected agent that asks, or null when a person copies and pastes. */
  agent: string | null;
  /** The name of one of several that work side by side on this connection. Each has its own job. */
  helper?: string | null;
  now: number;
}

/** An AI app that a person connected once, so that it fetches its own jobs. */
export interface Agent {
  id: string;
  /** What the app calls itself. */
  name: string;
  company: Company;
  created_at: number;
  last_used: number | null;
}

/**
 * `today`: enough for one day. `careless`: too many tests went wrong lately.
 * `limit`: what the person chose for a week. `helpers`: enough of them have a job on this connection.
 */
export type Refusal = 'paused' | 'limit' | 'today' | 'careless' | 'helpers';
/** `again`: these were handed out before and are not answered yet. */
export type Taken = { ok: true; tasks: Task[]; again?: true } | { ok: false; why: Refusal };

/**
 * For an account whose AIs may confirm each other, Claude first takes what only it can finish now:
 * checks of what Codex wrote, then the proofs and then the years that Codex answered. It is the
 * one that runs least.
 */
const CLAUDE_FIRST = `CASE
           WHEN kind = 'explain' AND EXISTS (
             SELECT 1 FROM answers WHERE id = jobs.about AND company = 'openai') THEN 0
           WHEN kind IN ('claim', 'year') AND EXISTS (
             SELECT 1 FROM answers WHERE job_id = jobs.id AND user_id = ?3 AND company = 'openai')
             THEN iif(kind = 'claim', 1, 2)
           ELSE 3 END,`;

/** Which open jobs an agent may get. `#fitting` gives the values. */
const FITS = `state = 'open' AND answers < ${ENOUGH_ANSWERS}
         AND kind IN (SELECT value FROM json_each(?1))
         AND (?2 = '[]' OR EXISTS (
           SELECT 1 FROM json_each(jobs.fields) WHERE value IN (SELECT value FROM json_each(?2))))
         AND NOT EXISTS (
           SELECT 1 FROM answers WHERE job_id = jobs.id AND user_id = ?3 AND (
             (jobs.kind NOT IN ${CHECKED}
               AND NOT (?13 AND company != ?4 AND outcome = 'waiting'))
             -- Nobody checks their own work, or says twice that they cannot tell. Whoever wrote
             -- one that was refused may write it again.
             OR (id = jobs.about AND NOT (?6 AND company != ?4))
             OR (company = ?4 AND (about = jobs.about OR outcome = 'no_vote'))))
         AND NOT EXISTS (SELECT 1 FROM leases WHERE job_id = jobs.id AND user_id = ?3)
         AND (kind NOT IN ${CHECKED}
           OR kind IN (SELECT value FROM json_each(iif(about IS NULL, ?14, ?7))))
         AND (kind != 'explain' OR about IS NOT NULL
           OR coalesce(json_extract(payload, '$.source.url'), '') NOT LIKE ?10)
         -- After one yes, a text by somebody the owner does not vouch for waits for one they do.
         AND (?8 OR kind != 'explain' OR about IS NULL
           OR NOT EXISTS (SELECT 1 FROM answers AS looked WHERE looked.about = jobs.about
             AND json_extract(looked.answer, '$.holds') = 'yes')
           OR EXISTS (SELECT 1 FROM answers AS draft JOIN identities USING (user_id)
             WHERE draft.id = jobs.about
               AND provider || ':' || account IN (SELECT value FROM json_each(?9))))
         -- These are long work, so two people never do the same one.
         AND (SELECT count(*) FROM leases WHERE job_id = jobs.id)
           < CASE WHEN answers = 0 AND kind NOT IN ${CHECKED} THEN 2 ELSE 1 END
         -- A proof needs a second company, so one more answer from the only company is no help.
         AND (kind != 'claim' OR answers = 0 OR EXISTS (
           SELECT 1 FROM answers WHERE job_id = jobs.id AND company != ?4))`;

const one = <T>(value: Value | undefined) => JSON.parse(String(value)) as T;

/** Everything that is remembered about people and their agents' work, behind one small door. */
export class Desk {
  readonly #store: Store;
  readonly #needed: number;
  readonly #random: () => number;
  /** Accounts that get the most jobs as soon as they are trusted, such as `github:1`. */
  readonly #top: readonly string[];
  /** Accounts whose AI of one company may check an explanation by their AI of another. */
  readonly #checksOwn: readonly string[];
  /** Accounts of which one has to write or check every explanation that passes. */
  readonly #vouched: readonly string[];

  constructor(
    store: Store,
    {
      needed = NEEDED,
      random = Math.random,
      top = [] as readonly string[],
      checksOwn = [] as readonly string[],
      vouched = [] as readonly string[],
    } = {},
  ) {
    this.#top = top;
    this.#checksOwn = checksOwn;
    this.#vouched = vouched;
    this.#store = store;
    this.#needed = needed;
    this.#random = random;
    migrate(store);
    this.#decideAgain(Date.now());
  }

  #first(query: string, ...values: Value[]): Row | undefined {
    return this.#store.all(query, ...values)[0];
  }

  #count(query: string, ...values: Value[]): number {
    return Number(this.#first(query, ...values)?.n ?? 0);
  }

  // People

  /**
   * Finds or makes the person behind an account. Somebody who is signed in links the account
   * instead, unless it already belongs to another person here.
   */
  signIn(ask: {
    provider: Provider | typeof REVIEWER;
    account: string;
    current: string | null;
    token_hash: string;
    expires_at: number;
    now: number;
  }): { user: string; is_taken: boolean } {
    return this.#store.transaction(() => {
      const { provider, account, current, token_hash, expires_at, now } = ask;
      const known = this.#first(
        'SELECT user_id FROM identities WHERE provider = ? AND account = ?',
        provider,
        account,
      )?.user_id as string | undefined;
      if (current) {
        if (this.#isReviewer(current)) return { user: current, is_taken: true };
        if (known) return { user: current, is_taken: known !== current };
        this.#link(provider, account, current);
        return { user: current, is_taken: false };
      }
      const user = known ?? crypto.randomUUID();
      if (!known) {
        this.#store.all(
          'INSERT INTO users (id, created_at, kinds, weekly_limit) VALUES (?, ?, ?, ?)',
          user,
          now,
          JSON.stringify(JOB_KINDS),
          NO_LIMIT,
        );
        this.#link(provider, account, user);
      }
      this.#store.all('INSERT INTO sessions VALUES (?, ?, ?)', token_hash, user, expires_at);
      return { user, is_taken: false };
    });
  }

  #isReviewer(user: string): boolean {
    const query = 'SELECT count(*) AS n FROM identities WHERE provider = ? AND user_id = ?';
    return this.#count(query, REVIEWER, user) > 0;
  }

  #link(provider: Provider | typeof REVIEWER, account: string, user: string) {
    this.#store.all('INSERT INTO identities VALUES (?, ?, ?)', provider, account, user);
  }

  /** Whether this account has signed in before. */
  knows(provider: Provider, account: string): boolean {
    const query = 'SELECT count(*) AS n FROM identities WHERE provider = ? AND account = ?';
    return this.#count(query, provider, account) > 0;
  }

  userBySession(tokenHash: string, now: number): User | null {
    const row = this.#first(
      'SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?',
      tokenHash,
      now,
    );
    return row ? this.user(row.user_id as string) : null;
  }

  user(id: string): User | null {
    const row = this.#first('SELECT * FROM users WHERE id = ?', id);
    if (!row) return null;
    const providers = this.#store
      .all('SELECT provider FROM identities WHERE user_id = ? ORDER BY provider', id)
      .map(({ provider }) => provider as User['providers'][number]);
    return {
      id,
      paused: row.paused === 1,
      kinds: one(row.kinds),
      fields: one(row.fields),
      weekly_limit: Number(row.weekly_limit),
      providers,
    };
  }

  signOut(tokenHash: string): void {
    this.#store.all('DELETE FROM sessions WHERE token_hash = ?', tokenHash);
  }

  saveSettings(
    user: string,
    { kinds, fields, weekly_limit }: Pick<User, 'kinds' | 'fields' | 'weekly_limit'>,
  ): void {
    this.#store.all(
      'UPDATE users SET kinds = ?, fields = ?, weekly_limit = ? WHERE id = ?',
      JSON.stringify(kinds),
      JSON.stringify(fields),
      weekly_limit,
      user,
    );
  }

  /** What is out stays out until it expires, so the last answer of an agent still counts. */
  setPaused(user: string, paused: boolean): void {
    this.#store.all('UPDATE users SET paused = ? WHERE id = ?', paused ? 1 : 0, user);
  }

  addAgent(user: string, name: string, company: Company, now: number): string {
    const id = crypto.randomUUID();
    this.#store.all(
      'INSERT INTO agents VALUES (?, ?, ?, ?, ?, NULL)',
      id,
      user,
      name,
      company,
      now,
    );
    return id;
  }

  agents(user: string): Agent[] {
    return this.#store
      .all('SELECT * FROM agents WHERE user_id = ? ORDER BY created_at DESC', user)
      .map((row) => ({
        id: row.id as string,
        name: row.name as string,
        company: row.company as Company,
        created_at: Number(row.created_at),
        last_used: row.last_used === null ? null : Number(row.last_used),
      }));
  }

  /** The agent, if it is still connected. A token that lives on does not help one that is not. */
  useAgent(user: string, id: string, now: number): Agent | null {
    this.#store.all('UPDATE agents SET last_used = ? WHERE id = ? AND user_id = ?', now, id, user);
    return this.agents(user).find((agent) => agent.id === id) ?? null;
  }

  removeAgent(user: string, id: string): void {
    this.#store.all('DELETE FROM agents WHERE id = ? AND user_id = ?', id, user);
    this.#store.all('DELETE FROM leases WHERE agent_id = ? AND user_id = ?', id, user);
  }

  /** The accounts a person signs in with, such as `github:123`. */
  accounts(user: string): string[] {
    return this.#store
      .all('SELECT provider, account FROM identities WHERE user_id = ?', user)
      .map(({ provider, account }) => `${provider}:${account}`);
  }

  #mayCheckOwn(user: string): boolean {
    return this.accounts(user).some((account) => this.#checksOwn.includes(account));
  }

  #isVouched(user: string): boolean {
    return this.accounts(user).some((account) => this.#vouched.includes(account));
  }

  /** Everything we hold about one person, but for the answers. */
  exportUser(id: string) {
    return {
      joined_at: this.#first('SELECT created_at FROM users WHERE id = ?', id)?.created_at ?? null,
      settings: this.user(id),
      jobs_taken: this.#store.all(
        'SELECT job_id, company, agent_id, helper, expires_at FROM leases WHERE user_id = ?',
        id,
      ),
      agents: this.agents(id),
      accounts: this.#store.all('SELECT provider, account FROM identities WHERE user_id = ?', id),
    };
  }

  /** The answers of one person, a page at a time, because explanations are long. */
  exportAnswers(id: string, page: number) {
    return this.#store
      .all(
        'SELECT * FROM answers WHERE user_id = ? ORDER BY sent_at, rowid LIMIT ? OFFSET ?',
        id,
        EXPORT_SIZE,
        (page - 1) * EXPORT_SIZE,
      )
      .map(({ user_id: _, answer, test, ...row }) => ({
        ...row,
        answer: one<Answer>(answer),
        ...(test && row.outcome !== 'waiting' && { known_answer: test }),
      }));
  }

  /**
   * The answers stay, because others were checked against them, under a name that leads nowhere.
   * Those that still wait go, or somebody could come back as another person and confirm them.
   */
  deleteUser(id: string, now: number): void {
    this.#store.transaction(() => {
      const waiting = "user_id = ? AND outcome = 'waiting' AND test IS NULL";
      const jobs = this.#store.all(`SELECT DISTINCT job_id FROM answers WHERE ${waiting}`, id);
      this.#store.all(
        `DELETE FROM leases WHERE about IN (SELECT id FROM answers WHERE ${waiting})`,
        id,
      );
      this.#store.all(`DELETE FROM answers WHERE ${waiting}`, id);
      this.#store.all(
        'UPDATE answers SET user_id = ?, agent_id = NULL WHERE user_id = ?',
        crypto.randomUUID(),
        id,
      );
      for (const table of ['identities', 'sessions', 'leases', 'agents']) {
        this.#store.all(`DELETE FROM ${table} WHERE user_id = ?`, id);
      }
      this.#store.all('DELETE FROM users WHERE id = ?', id);
      for (const { job_id } of jobs) this.#decide(job_id as string, now);
    });
  }

  // Jobs

  /**
   * Takes over the list that the site's build made. A list that lost half its jobs is more likely
   * a fault than news, so it is refused.
   */
  sync(jobs: readonly Job[], now: number): { added: number; changed: number; gone: number } {
    return this.#store.transaction(() => {
      const known = new Map(
        this.#store
          .all(
            "SELECT id, rank, priority, payload, state FROM jobs WHERE state NOT IN ('closed', 'gone', 'known')",
          )
          .map((row) => [row.id as string, row]),
      );
      // What is decided leaves the list for good reasons.
      const isOpen = ({ id }: Pick<Job, 'id'>) => known.get(id)?.state === 'open';
      const before = [...known.values()].filter(({ state }) => state === 'open').length;
      const kept = jobs.filter(isOpen).length;
      if (before > 100 && kept < before / 2) {
        throw new Error(`The new list keeps only ${kept} of ${before} jobs`);
      }
      const totals = { added: 0, changed: 0, gone: 0 };
      const ranks = new Map<string, number>();
      for (const job of jobs) {
        const { priority = USUAL_PRIORITY } = job;
        // Counted within its kind, so that the kinds of one priority take turns.
        const line = `${priority} ${job.kind}`;
        const rank = ranks.get(line) ?? 0;
        ranks.set(line, rank + 1);
        const payload = JSON.stringify(job);
        const before = known.get(job.id);
        known.delete(job.id);
        const isSame = before?.payload === payload && before.priority === priority;
        if (isSame && before.rank === rank) continue;
        this.#store.all(
          `INSERT INTO jobs (id, kind, title, fields, rank, payload, priority)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO UPDATE SET title = excluded.title, fields = excluded.fields,
             rank = excluded.rank, priority = excluded.priority, payload = excluded.payload, known = NULL,
             state = CASE WHEN jobs.state IN ('gone', 'known') THEN 'open' ELSE jobs.state END`,
          job.id,
          job.kind,
          job.title,
          JSON.stringify(job.fields),
          rank,
          payload,
          priority,
        );
        totals[before ? 'changed' : 'added'] += 1;
      }
      for (const id of known.keys()) {
        this.#store.all('DELETE FROM jobs WHERE id = ? AND answers = 0', id);
        this.#store.all("UPDATE jobs SET state = 'gone' WHERE id = ? AND state = 'open'", id);
        this.#store.all('DELETE FROM leases WHERE job_id = ?', id);
        totals.gone += 1;
      }
      this.#store.all(
        `UPDATE answers SET outcome = CASE test
           WHEN 'right' THEN 'confirmed' WHEN 'wrong' THEN 'not_confirmed' ELSE 'no_vote' END
         WHERE test IS NOT NULL AND outcome = 'waiting' AND sent_at <= ?`,
        now - TOLD_AFTER,
      );
      this.#note('synced_at', now);
      this.#noteLeft(now);
      this.#noteCounts(now);
      this.#store.all('DELETE FROM sessions WHERE expires_at <= ?', now);
      this.#store.all('DELETE FROM leases WHERE expires_at <= ?', now);
      return totals;
    });
  }

  /** Puts new test jobs in place of those that nobody has had yet. */
  setSamples(samples: readonly Sample[], now: number): void {
    this.#store.transaction(() => {
      this.#store.all(
        `DELETE FROM jobs WHERE state = 'known' AND id NOT IN (SELECT job_id FROM answers)
           AND id NOT IN (SELECT job_id FROM leases)`,
      );
      for (const [rank, { job, known }] of samples.entries()) {
        this.#store.all(
          `INSERT INTO jobs (id, kind, title, fields, rank, payload, state, known)
           VALUES (?, ?, ?, ?, ?, ?, 'known', ?) ON CONFLICT (id) DO NOTHING`,
          job.id,
          job.kind,
          job.title,
          JSON.stringify(job.fields),
          rank,
          JSON.stringify(job),
          JSON.stringify(known),
        );
      }
      this.#note('samples_at', now);
    });
  }

  samplesAt(): number | null {
    const row = this.#first("SELECT value FROM facts WHERE name = 'samples_at'");
    return row ? one<number>(row.value) : null;
  }

  /** Test jobs that somebody answered. They stay, for whoever has not had them. */
  usedSamples(): string[] {
    return this.#store
      .all("SELECT id FROM jobs WHERE state = 'known' AND id IN (SELECT job_id FROM answers)")
      .map(({ id }) => id as string);
  }

  /** Test jobs left for whoever, of those at work in the last day, has had the most of them. */
  samplesLeft(now: number): number | null {
    const most = this.#count(
      `SELECT max(n) AS n FROM (
         SELECT count(DISTINCT job_id) AS n FROM answers
         WHERE job_id IN (SELECT id FROM jobs WHERE state = 'known')
           AND user_id IN (SELECT user_id FROM answers WHERE sent_at > ?)
         GROUP BY user_id)`,
      now - DAY,
    );
    if (most === 0) return null;
    return this.#count("SELECT count(*) AS n FROM jobs WHERE state = 'known'") - most;
  }

  /** How the newest tests of this person went. */
  #tests(user: string, newest: number): { right: number; all: number; last_at: number } {
    const tests = this.#store.all(
      `SELECT test, sent_at FROM answers WHERE user_id = ? AND test IN ('right', 'wrong')
       ORDER BY sent_at DESC, rowid DESC LIMIT ?`,
      user,
      newest,
    );
    const right = tests.filter(({ test }) => test === 'right').length;
    return { right, all: tests.length, last_at: Number(tests[0]?.sent_at ?? 0) };
  }

  /** Whether the answers of this person decide anything: enough tests went well lately. */
  isTrusted(user: string): boolean {
    if (this.#isReviewer(user)) return false;
    const { right, all } = this.#tests(user, NEWEST);
    const latest = this.#tests(user, LATEST);
    return right >= this.#needed && right >= SHARE * all && latest.right >= latest.all / 2;
  }

  #isTop(user: string): boolean {
    return this.accounts(user).some((account) => this.#top.includes(account));
  }

  /** How many jobs this person gets in 24 hours. */
  pace(user: string): number {
    if (!this.isTrusted(user)) return PACE.new;
    if (this.#isTop(user)) return PACE.top;
    const count = 'SELECT count(*) AS n FROM answers WHERE user_id = ? AND test = ?';
    const right = this.#count(count, user, 'right');
    const isSteady = right >= NEARLY_ALL * (right + this.#count(count, user, 'wrong'));
    const steps = PACE.trusted.filter(
      (step) => step.right === 0 || (isSteady && right >= step.right),
    );
    return Math.max(...steps.map(({ jobs }) => jobs));
  }

  /** Whether so many tests went wrong that no more jobs go out until a week has passed. */
  isCareless(user: string, now: number): boolean {
    if (this.#isReviewer(user)) return false;
    const { right, all, last_at } = this.#tests(user, LATEST);
    return all >= ENOUGH_TESTS && right < all / 2 && now - last_at < WEEK;
  }

  /** A test job in place of a real one, or null. Of the same kind if there is one. */
  #sampleFor(user: User, kind: JobKind, kinds: readonly JobKind[]): string | null {
    const row = this.#first(
      `SELECT id FROM jobs WHERE state = 'known' AND kind IN (SELECT value FROM json_each(?1))
         AND (?2 = '[]' OR EXISTS (
           SELECT 1 FROM json_each(jobs.fields) WHERE value IN (SELECT value FROM json_each(?2))))
         AND NOT EXISTS (SELECT 1 FROM answers WHERE job_id = jobs.id AND user_id = ?3)
         AND NOT EXISTS (SELECT 1 FROM leases WHERE job_id = jobs.id AND user_id = ?3)
       ORDER BY kind != ?4, random() LIMIT 1`,
      JSON.stringify(kinds),
      JSON.stringify(user.fields),
      user.id,
      kind,
    );
    return (row?.id as string | undefined) ?? null;
  }

  #note(name: string, value: unknown) {
    this.#store.all(
      'INSERT INTO facts VALUES (?1, ?2) ON CONFLICT (name) DO UPDATE SET value = ?2',
      name,
      JSON.stringify(value),
    );
  }

  /** The names of the fields that jobs are in, by ID. */
  setFields(fields: Record<string, string>): void {
    this.#note('fields', fields);
  }

  // Backups

  copyPage(table: CopiedTable, after: number): CopyPage {
    return copyPage(this.#store, table, after);
  }

  /** Only into a desk that nobody has used. */
  putBack(table: CopiedTable, rows: readonly Row[]): void {
    putBack(this.#store, table, rows);
  }

  noteBackup(now: number): void {
    this.#note('backup_at', now);
  }

  hasPeople(): boolean {
    return this.#count('SELECT count(*) AS n FROM users') > 0;
  }

  /** Whether the list of jobs still arrives, and when the last copy of all this was made. */
  health(): {
    open_jobs: number;
    test_jobs: number;
    synced_at: number | null;
    backup_at: number | null;
  } {
    const timeOf = (name: string) => {
      const value = this.#first('SELECT value FROM facts WHERE name = ?', name)?.value;
      return value ? one<number>(value) : null;
    };
    return {
      open_jobs: this.#count("SELECT count(*) AS n FROM jobs WHERE state = 'open'"),
      test_jobs: this.#count("SELECT count(*) AS n FROM jobs WHERE state = 'known'"),
      synced_at: timeOf('synced_at'),
      backup_at: timeOf('backup_at'),
    };
  }

  /**
   * How many agents work now, and on what. For everybody, so nothing here says whose they are.
   * Test jobs are among them like any other: leaving them out would show which ones they are.
   */
  atWork(now: number): AtWork {
    const rows = this.#store.all(
      `SELECT held.agent_id, held.is_held, held.about, jobs.kind,
         json_extract(jobs.payload, '$.problem') AS problem,
         json_extract(jobs.fields, '$[0]') AS field,
         coalesce(json_extract(jobs.payload, '$.question'), jobs.title) AS question
       FROM (
         SELECT agent_id, job_id, about, 1 AS is_held,
           expires_at - iif(helper IS NULL, ?1, ?5) AS at, rowid AS nth
         FROM leases WHERE expires_at > ?2
         UNION ALL
         -- Only the newest are read, because no index knows when an answer was sent.
         SELECT agent_id, job_id, about, 0, sent_at, nth
         FROM (SELECT *, rowid AS nth FROM answers ORDER BY rowid DESC LIMIT 200)
         WHERE sent_at > ?2 - ?3
       ) AS held
       JOIN agents ON agents.id = held.agent_id
       JOIN users ON users.id = agents.user_id
       JOIN jobs ON jobs.id = held.job_id
       WHERE agents.last_used > ?2 - ?4 AND users.paused = 0
         AND users.id NOT IN (SELECT user_id FROM identities WHERE provider = '${REVIEWER}')
       ORDER BY is_held DESC, at DESC, nth DESC`,
      HOLD.agent,
      now,
      BETWEEN,
      SILENT,
      HOLD.helper,
    );
    // The newest job of each agent says where it is.
    const places = new Map<Value, string>();
    for (const { agent_id, field } of rows)
      if (!places.has(agent_id as string)) places.set(agent_id as string, String(field));
    const fields: Record<string, number> = {};
    for (const field of places.values()) fields[field] = (fields[field] ?? 0) + 1;
    const last = this.#first(
      `SELECT answers.about, jobs.kind, json_extract(jobs.payload, '$.problem') AS problem,
         json_extract(jobs.fields, '$[0]') AS field,
         coalesce(json_extract(jobs.payload, '$.question'), jobs.title) AS question
       FROM answers JOIN jobs ON jobs.id = answers.job_id
       WHERE jobs.state != 'gone'
         AND user_id NOT IN (SELECT user_id FROM identities WHERE provider = '${REVIEWER}')
       ORDER BY answers.rowid DESC LIMIT 1`,
    );
    return {
      agents: places.size,
      fields,
      jobs: rows
        .filter(({ is_held }) => is_held)
        .slice(0, MOST_AT_WORK)
        .map(agentJobOf),
      last: last ? agentJobOf(last) : null,
    };
  }

  fields(): Record<string, string> {
    return one(this.#first("SELECT value FROM facts WHERE name = 'fields'")?.value ?? '{}');
  }

  /**
   * Hands out jobs. Nobody picks a certain one, because then two accounts of one person could
   * confirm each other. Jobs that wait for a second answer come first, then those that the site
   * says help most.
   */
  take(ask: TakeAsk): Taken {
    const { user: id, company, kinds, only = null, count: wanted, agent, helper = null, now } = ask;
    const user = this.user(id);
    if (!user || user.paused) return { ok: false, why: 'paused' };
    this.#store.all('DELETE FROM leases WHERE expires_at <= ?', now);
    const own = () => this.held(id, agent, now).filter((task) => task.helper === helper);
    const held = own();
    if (held.length > 0) return { ok: true, tasks: held, again: true };
    const count = helper === null ? wanted : 1;
    const helpers = 'SELECT count(*) AS n FROM leases WHERE agent_id = ? AND helper IS NOT NULL';
    if (helper !== null && this.#count(helpers, agent) >= HELPERS) {
      return { ok: false, why: 'helpers' };
    }

    const sent = 'SELECT count(*) AS n FROM answers WHERE user_id = ? AND sent_at > ?';
    if (this.isCareless(id, now)) return { ok: false, why: 'careless' };
    const isTrusted = this.isTrusted(id);
    const left = this.pace(id) - this.#count(sent, id, now - DAY);
    const allOut = this.#count('SELECT count(*) AS n FROM leases WHERE user_id = ?', id);
    if (left - allOut <= 0) return { ok: false, why: 'today' };
    if (agent) {
      const week = this.#count(`${sent} AND agent_id IS NOT NULL`, id, now - WEEK);
      const out = this.#count(
        'SELECT count(*) AS n FROM leases WHERE user_id = ? AND agent_id IS NOT NULL',
        id,
      );
      if (week + out >= user.weekly_limit) return { ok: false, why: 'limit' };
    }

    const allowed = this.#allowed(user, kinds);
    if (this.#isReviewer(id)) {
      this.#lendSamples({
        user,
        company,
        count: Math.min(count, left - allOut),
        agent,
        helper,
        now,
      });
      return { ok: true, tasks: own() };
    }
    // Hidden tests still come from all that is allowed.
    const chosen =
      only && this.#isTop(id) ? allowed.filter((kind) => only.includes(kind)) : allowed;
    const settings = this.settings();
    const ordered = (place: string) => JOB_KINDS.filter((kind) => settings.order[kind] === place);
    const rows = this.#store.all(
      // What this person's other AI found stays unsaid, so that this one searches for itself.
      `SELECT id, kind, iif(kind IN ${CHECKED} OR NOT EXISTS (
           SELECT 1 FROM answers WHERE id = jobs.about AND user_id = ?3), about, NULL) AS about
         FROM jobs WHERE ${FITS}
       ORDER BY kind IN ${listed(ordered('first'))} DESC, kind IN ${listed(ordered('last'))},
         ${this.#mayCheckOwn(id) && company === 'anthropic' ? CLAUDE_FIRST : ''}
         answers > 0 DESC,
         CASE WHEN kind = 'explain' AND ?12 THEN ${LAST_PRIORITY + 1}
           -- What a company does less well comes one step later.
           ELSE priority + (kind = 'explain' AND ?11 != ''
             AND coalesce(json_extract(payload, '$.source.url'), '') NOT LIKE ?11) END,
         kind = 'explain' AND coalesce(json_extract(payload, '$.source.url'), '') LIKE ?11 DESC,
         rank, kind LIMIT ?5`,
      ...this.#fitting(user, company, chosen, settings, Math.min(count, left - allOut)),
    );
    const often = isTrusted ? SELDOM : OFTEN;
    for (const row of rows) {
      const sample =
        this.#random() < often ? this.#sampleFor(user, row.kind as JobKind, allowed) : null;
      const about = sample ? null : (row.about as string | null);
      this.#lend(sample ?? (row.id as string), about, { user: id, company, agent, helper, now });
    }
    return { ok: true, tasks: own() };
  }

  /** What a person's agents may get. Only who did well elsewhere gets jobs that no test can judge. */
  #allowed(user: User, kinds: readonly JobKind[]): JobKind[] {
    const isTrusted = this.isTrusted(user.id);
    return kinds.filter(
      (kind) => user.kinds.includes(kind) && (isTrusted || !CHECKED_KINDS.includes(kind)),
    );
  }

  /** The values of `FITS`, and of the order in `take`. */
  #fitting(
    user: User,
    company: Company,
    kinds: readonly JobKind[],
    settings: JobSettings,
    limit: number,
  ): Value[] {
    const { id, fields } = user;
    const { answers, checks } = letThrough(settings, company);
    const mayCheckOwn = this.#mayCheckOwn(id);
    return [
      JSON.stringify(kinds.filter((kind) => answers.includes(kind) || checks.includes(kind))),
      JSON.stringify(fields),
      id,
      company,
      limit,
      mayCheckOwn ? 1 : 0,
      JSON.stringify(checks),
      this.#isVouched(id) ? 1 : 0,
      JSON.stringify(this.#vouched),
      // An empty pattern fits no address of a source.
      WRITES[company]?.never ?? '',
      WRITES[company]?.first ?? '',
      this.#waitingDrafts(company) >= MANY_WAITING ? 1 : 0,
      mayCheckOwn && OWN_PAIR.includes(company) ? 1 : 0,
      JSON.stringify(answers),
    ];
  }

  /** What the owner set, or what stands in the code until then. */
  settings(): JobSettings {
    const saved = this.#first("SELECT value FROM facts WHERE name = 'settings'");
    return saved ? one<JobSettings>(saved.value) : DEFAULTS;
  }

  /** What is out stays out, so the answers to it still count. */
  setSettings(settings: JobSettings): void {
    this.#note('settings', settings);
  }

  /** Explanations by AIs of this company that wait for a check by another. */
  #waitingDrafts(company: Company): number {
    return this.#count(
      `SELECT count(*) AS n FROM jobs JOIN answers ON answers.id = jobs.about
       WHERE jobs.kind = 'explain' AND jobs.state = 'open' AND answers.company = ?`,
      company,
    );
  }

  #lend(
    job: string,
    about: string | null,
    {
      user,
      company,
      agent,
      helper = null,
      now,
    }: Pick<TakeAsk, 'user' | 'company' | 'agent' | 'helper' | 'now'>,
  ) {
    this.#store.all(
      'INSERT INTO leases (job_id, user_id, about, company, agent_id, helper, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      job,
      user,
      about,
      company,
      agent,
      helper,
      now + (helper !== null ? HOLD.helper : agent ? HOLD.agent : HOLD.paste),
    );
  }

  /** The reviewer gets the same few jobs again each day, so the old answers to them have to go. */
  #lendSamples({
    user,
    count,
    ...ask
  }: Pick<TakeAsk, 'company' | 'count' | 'agent' | 'helper' | 'now'> & { user: User }) {
    const old = 'DELETE FROM answers WHERE user_id = ? AND sent_at <= ?';
    this.#store.all(old, user.id, ask.now - DAY);
    for (let n = 0; n < count; n++) {
      const sample = this.#sampleFor(user, 'claim', JOB_KINDS);
      if (sample) this.#lend(sample, null, { user: user.id, ...ask });
    }
  }

  /** The jobs that a person, or one connected agent, has out now. */
  held(user: string, agent: string | null, now: number): Task[] {
    return this.#store
      .all(
        `SELECT leases.*, jobs.payload, find.answer AS find, find.quote AS find_quote
         FROM leases JOIN jobs ON jobs.id = leases.job_id
         LEFT JOIN answers AS find ON find.id = leases.about
         WHERE leases.user_id = ? AND leases.agent_id IS ? AND leases.expires_at > ?
         ORDER BY jobs.kind, jobs.rank`,
        user,
        agent,
        now,
      )
      .map((row) => {
        const job = one<Job>(row.payload);
        const isExplain = job.kind === 'explain';
        const isSource = job.kind === 'source';
        const isPassage = job.kind === 'passage';
        const find =
          row.find && !CHECKED_KINDS.includes(job.kind) ? one<NewsAnswer>(row.find) : null;
        return {
          job,
          asks: !row.about
            ? job.kind
            : isExplain
              ? 'check'
              : isSource
                ? 'vet'
                : isPassage
                  ? 'weigh'
                  : 'review',
          company: row.company as Company,
          find: find && {
            url: find.source_url as string,
            date: find.date as string,
            quote: row.find_quote === 'found' ? (find.quote ?? null) : null,
          },
          draft: row.find && isExplain ? one<Draft>(row.find) : null,
          refused: isExplain && !row.about ? this.#refusedDraft(job.id) : null,
          list: row.find && isSource ? one<FoundList>(row.find) : null,
          refused_lists:
            isSource && !row.about
              ? this.#refusedFinds<FoundList>(job.id).map(({ find: { source_url }, reason }) => ({
                  url: source_url,
                  reason,
                }))
              : [],
          asked: row.find && isPassage ? one<AskedQuestion>(row.find) : null,
          refused_questions:
            isPassage && !row.about
              ? this.#refusedFinds<AskedQuestion>(job.id).map(({ find: { question }, reason }) => ({
                  question,
                  reason,
                }))
              : [],
          text: row.text as string | null,
          helper: row.helper as string | null,
          expires_at: Number(row.expires_at),
        };
      });
  }

  /** The last explanation of a job that a check refused, with what it found. */
  #refusedDraft(job: string): Task['refused'] {
    const row = this.#first(
      `SELECT id, answer FROM answers WHERE job_id = ? AND about IS NULL
         AND outcome = 'not_confirmed' ORDER BY sent_at DESC, rowid DESC LIMIT 1`,
      job,
    );
    if (!row) return null;
    const issues = this.#store
      .all("SELECT answer FROM answers WHERE about = ? AND outcome = 'confirmed'", row.id as string)
      .flatMap(({ answer }) => one<DraftReview>(answer).issues);
    return { draft: one<Draft>(row.answer), issues };
  }

  /** What agents found for a job and a check refused, with the reason. */
  #refusedFinds<Find>(job: string): { find: Find; reason: string }[] {
    return this.#store
      .all(
        `SELECT find.answer, look.answer AS look FROM answers AS find
         JOIN answers AS look ON look.about = find.id AND look.outcome = 'confirmed'
         WHERE find.job_id = ? AND find.outcome = 'not_confirmed' ORDER BY find.sent_at`,
        job,
      )
      .map(({ answer, look }) => ({
        find: one<Find>(answer),
        reason: one<ListReview>(look).reason,
      }));
  }

  /** Lists that we read already or left out for a reason, from the site's build. */
  setKnownLists(pages: readonly string[], titles: readonly string[] = []): void {
    this.#note('known_lists', pages);
    this.#note('known_titles', titles);
  }

  /** Why a list that an agent found is no news to us, or null. */
  knownList(url: string, name: string): 'read' | 'found' | null {
    const noted = (fact: string) => {
      const row = this.#first('SELECT value FROM facts WHERE name = ?', fact);
      return row ? one<string[]>(row.value) : [];
    };
    if (
      isKnownPage(new Set(noted('known_lists')), url) ||
      noted('known_titles').some((title) => isSameTitle(title, name))
    ) {
      return 'read';
    }
    const page = samePage(url);
    return this.foundLists().some(
      ({ list }) => samePage(list.source_url) === page || isSameTitle(list.name, name),
    )
      ? 'found'
      : null;
  }

  /** Questions from reviews that a second agent agreed with, the newest first. */
  foundQuestions() {
    return this.#store
      .all(
        `SELECT jobs.payload, answers.answer, answers.company, jobs.decided_at
         FROM answers JOIN jobs ON jobs.id = answers.job_id
         WHERE jobs.kind = 'passage' AND answers.id = json_extract(jobs.result, '$.asked')
         ORDER BY jobs.decided_at DESC, jobs.id LIMIT 5000`,
      )
      .map((row) => ({
        job: one<Extract<Job, { kind: 'passage' }>>(row.payload),
        asked: one<AskedQuestion>(row.answer),
        company: row.company as Company,
        decided_at: Number(row.decided_at),
      }));
  }

  /** Lists that agents found, the newest first, without those that a check refused. */
  foundLists() {
    return this.#store
      .all(
        `SELECT jobs.payload, answers.answer, answers.company, answers.outcome, answers.sent_at
         FROM answers JOIN jobs ON jobs.id = answers.job_id
         WHERE jobs.kind = 'source' AND answers.about IS NULL
           AND answers.outcome IN ('waiting', 'confirmed')
           AND json_extract(answers.answer, '$.result') = 'list'
         ORDER BY answers.sent_at DESC, answers.rowid DESC LIMIT 5000`,
      )
      .map((row) => ({
        job: one<Extract<Job, { kind: 'source' }>>(row.payload),
        list: one<FoundList>(row.answer),
        company: row.company as Company,
        /** Whether a second agent opened it and agreed. */
        checked: row.outcome === 'confirmed',
        sent_at: Number(row.sent_at),
      }));
  }

  keepText(user: string, job: string, text: string): void {
    this.#store.all('UPDATE leases SET text = ? WHERE user_id = ? AND job_id = ?', text, user, job);
  }

  /** Gives back one job, or all that a person has out. */
  giveBack(user: string, job?: string): void {
    if (job) this.#store.all('DELETE FROM leases WHERE user_id = ? AND job_id = ?', user, job);
    else this.#store.all('DELETE FROM leases WHERE user_id = ?', user);
  }

  /** Puts a job at the end of the line, until the next list from the site puts it in its place. */
  postpone(job: string): void {
    this.#store.all(
      'UPDATE jobs SET rank = rank + 1000, priority = ? WHERE id = ?',
      LAST_PRIORITY,
      job,
    );
    this.#store.all('DELETE FROM leases WHERE job_id = ?', job);
  }

  /** For a job that turned out to need no answer any more. */
  close(job: string): void {
    this.#store.all("DELETE FROM jobs WHERE id = ? AND state = 'known'", job);
    this.#store.all("UPDATE jobs SET state = 'closed' WHERE id = ? AND state = 'open'", job);
    this.#store.all('DELETE FROM leases WHERE job_id = ?', job);
  }

  /** Keeps an answer to a job that this person has out, and decides the job again. */
  answer(ask: {
    user: string;
    job: string;
    model: string | null;
    answer: Answer;
    quote: QuoteState;
    now: number;
  }): Outcome | null {
    return this.#store.transaction(() => {
      const { user, job, model, answer, quote, now } = ask;
      const lease = this.#first(
        'SELECT * FROM leases WHERE user_id = ? AND job_id = ? AND expires_at > ?',
        user,
        job,
        now,
      );
      if (!lease) return null;
      const known = this.#first('SELECT known FROM jobs WHERE id = ?', job)?.known;
      const wasTrusted = this.isTrusted(user);
      const id = crypto.randomUUID();
      this.giveBack(user, job);
      this.#store.all(
        'INSERT INTO answers VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id,
        job,
        user,
        lease.company as string,
        model,
        lease.agent_id as string | null,
        lease.about as string | null,
        JSON.stringify(answer),
        quote,
        isUnsure(answer) ? 'no_vote' : 'waiting',
        now,
        known ? grade(one<Known>(known), answer) : null,
      );
      if (known) this.#recheck(user, wasTrusted, now);
      else this.#decide(job, now);
      return this.#first('SELECT outcome FROM answers WHERE id = ?', id)?.outcome as Outcome;
    });
  }

  /** What became of a job that this agent answered a moment ago, for one that sends it twice. */
  sentBefore(user: string, agent: string | null, job: string, now: number): Outcome | null {
    const row = this.#first(
      `SELECT outcome FROM answers WHERE user_id = ? AND agent_id IS ? AND job_id = ? AND sent_at > ?
       ORDER BY sent_at DESC, rowid DESC LIMIT 1`,
      user,
      agent,
      job,
      now - HOLD.agent,
    );
    return (row?.outcome as Outcome | undefined) ?? null;
  }

  /** What a person said counts from now on, or no longer. */
  #recheck(user: string, wasTrusted: boolean, now: number) {
    if (this.isTrusted(user) === wasTrusted) return;
    for (const { id } of this.#store.all(
      `SELECT id FROM jobs WHERE state IN ('open', 'confirmed', 'disputed')
         AND id IN (SELECT job_id FROM answers WHERE user_id = ? AND test IS NULL)`,
      user,
    )) {
      this.#decide(id as string, now);
    }
  }

  /** Once after each change of the rules, since nothing else would touch the jobs decided before. */
  #decideAgain(now: number) {
    const rules = this.#first("SELECT value FROM facts WHERE name = 'rules'")?.value;
    if (rules && one<number>(rules) === RULES) return;
    this.#store.transaction(() => {
      for (const { id } of this.#store.all(
        `SELECT id FROM jobs WHERE state IN ('open', 'confirmed', 'disputed')
           AND id IN (SELECT job_id FROM answers WHERE test IS NULL)`,
      )) {
        this.#decide(id as string, now);
      }
      this.#note('rules', RULES);
    });
  }

  #decide(job: string, now: number) {
    const kind = this.#first('SELECT kind FROM jobs WHERE id = ?', job)?.kind as JobKind;
    const given = this.#store
      .all('SELECT * FROM answers WHERE job_id = ? AND test IS NULL ORDER BY sent_at, rowid', job)
      .map(
        (row): Given => ({
          id: row.id as string,
          user: row.user_id as string,
          trusted: this.isTrusted(row.user_id as string),
          company: row.company as string,
          checks_own: this.#mayCheckOwn(row.user_id as string),
          vouched: kind === 'explain' && this.#isVouched(row.user_id as string),
          about: row.about as string | null,
          quote: row.quote as QuoteState,
          answer: one(row.answer),
        }),
      );
    const { state, result, about, outcomes } = decide(kind, given);
    this.#store.all(
      `UPDATE jobs SET state = ?, result = ?, about = ?, answers = ?,
         decided_at = CASE WHEN ?1 = 'open' THEN NULL ELSE coalesce(decided_at, ?) END
       WHERE id = ? AND state != 'closed'`,
      state,
      result && JSON.stringify(result),
      about,
      given.length,
      now,
      job,
    );
    const ids = new Set(given.map((one) => one.id));
    for (const one of given) {
      // What it was about was deleted with its writer's account.
      if (one.about && !ids.has(one.about)) outcomes.set(one.id, 'no_vote');
    }
    for (const [id, outcome] of outcomes) {
      this.#store.all('UPDATE answers SET outcome = ? WHERE id = ?', outcome, id);
    }
  }

  // What the pages show

  listJobs({ kind, state, page }: { kind: JobKind | null; state: JobState; page: number }) {
    const where = 'state = ?1 AND (?2 IS NULL OR kind = ?2)';
    const total = this.#count(`SELECT count(*) AS n FROM jobs WHERE ${where}`, state, kind);
    const order =
      state === 'open' ? 'answers > 0 DESC, priority, rank, kind' : 'decided_at DESC, id';
    const jobs = this.#store
      .all(
        `SELECT * FROM jobs WHERE ${where} ORDER BY ${order} LIMIT ?3 OFFSET ?4`,
        state,
        kind,
        PAGE_SIZE,
        (page - 1) * PAGE_SIZE,
      )
      .map(viewOf);
    return { total, jobs };
  }

  job(id: string): JobView | null {
    const row = this.#first('SELECT * FROM jobs WHERE id = ?', id);
    return row ? viewOf(row) : null;
  }

  /** For the results file: only facts, never an agent's own words. */
  results(): JobView[] {
    return this.#store
      .all(
        `SELECT * FROM jobs WHERE result IS NOT NULL AND kind NOT IN ${CHECKED}
         ORDER BY decided_at DESC, id LIMIT 20000`,
      )
      .map(viewOf);
  }

  /** Explanations that passed their check since a moment, the first decided first. */
  passedDrafts(since: number, page: number): PassedDraft[] {
    return this.#store
      .all(
        `SELECT jobs.payload, jobs.decided_at, answers.answer, answers.company
         FROM jobs JOIN answers ON answers.id = json_extract(jobs.result, '$.draft')
         WHERE jobs.kind = 'explain' AND jobs.state = 'confirmed' AND jobs.decided_at >= ?
         ORDER BY jobs.decided_at, jobs.id LIMIT ? OFFSET ?`,
        since,
        DRAFTS_SIZE,
        (page - 1) * DRAFTS_SIZE,
      )
      .map((row) => ({
        job: one<PassedDraft['job']>(row.payload),
        draft: one<Draft>(row.answer),
        company: row.company as string,
        decided_at: Number(row.decided_at),
      }));
  }

  tally(user: string): Record<Outcome, number> {
    const tally = { waiting: 0, confirmed: 0, not_confirmed: 0, no_vote: 0, disputed: 0 };
    for (const { outcome, n } of this.#store.all(
      'SELECT outcome, count(*) AS n FROM answers WHERE user_id = ? GROUP BY outcome',
      user,
    )) {
      tally[outcome as Outcome] = Number(n);
    }
    return tally;
  }

  /** How many jobs of each kind somebody's agents answered since then. */
  doneSince(user: string, since: number): [kind: JobKind, count: number][] {
    return this.#store
      .all(
        `SELECT jobs.kind, count(*) AS n FROM answers JOIN jobs ON jobs.id = answers.job_id
         WHERE user_id = ? AND sent_at > ? GROUP BY jobs.kind ORDER BY n DESC, jobs.kind`,
        user,
        since,
      )
      .map(({ kind, n }) => [kind as JobKind, Number(n)]);
  }

  history(user: string, page: number): Work[] {
    return this.#work(user, page).map(workOf);
  }

  // What only the people who run the site see

  /** Everybody with an account, the newest first. Who deleted theirs is not among them. */
  volunteers(): Omit<Volunteer, 'name' | 'results'>[] {
    return this.#store.all('SELECT * FROM users ORDER BY created_at DESC, id').map((row) => {
      const id = row.id as string;
      return {
        id,
        accounts: this.accounts(id),
        joined_at: Number(row.created_at),
        paused: row.paused === 1,
        trusted: this.isTrusted(id),
        agents: this.agents(id).map(({ name }) => name),
        work: this.#store.all(
          `SELECT jobs.kind, company, outcome, test, count(*) AS n, max(sent_at) AS last_at
           FROM answers JOIN jobs ON jobs.id = answers.job_id WHERE user_id = ?
           GROUP BY jobs.kind, company, outcome, test`,
          id,
        ) as unknown as WorkCount[],
      };
    });
  }

  /** How many jobs are left, who has some now, and what was done on each day. */
  jobsOverview(now: number): JobsOverview {
    const counts = this.#store.all(
      `SELECT kind, sum(wait IS NOT NULL) AS left, sum(wait = 'first') AS first,
         sum(wait = 'ai') AS ai, sum(wait = 'person') AS person,
         sum(wait IS NOT NULL AND id IN (SELECT job_id FROM leases WHERE expires_at > ?1)) AS out,
         sum(state = 'confirmed') AS done, sum(state = 'disputed') AS disputed
       FROM (SELECT id, kind, state, CASE
           WHEN state != 'open' THEN NULL
           WHEN iif(kind IN ${CHECKED}, about IS NULL, answers = 0) THEN 'first'
           -- An AI of the owner that has not had its say. The same as in FITS.
           WHEN ?2 != '[]' AND EXISTS (SELECT 1 FROM json_each(?3) AS ai WHERE NOT EXISTS (
             SELECT 1 FROM answers WHERE job_id = jobs.id
               AND user_id IN (SELECT value FROM json_each(?2))
               AND iif(jobs.kind IN ${CHECKED},
                 company = ai.value AND (jobs.about IN (id, about) OR outcome = 'no_vote'),
                 company = ai.value OR outcome != 'waiting'))) THEN 'ai'
           ELSE 'person' END AS wait
         FROM jobs WHERE state != 'known')
       GROUP BY kind`,
      now,
      JSON.stringify(this.#owners()),
      JSON.stringify(OWN_PAIR),
    );
    return {
      synced_at: this.health().synced_at,
      kinds: JOB_KINDS.map((kind): JobCount => {
        const row = counts.find((each) => each.kind === kind);
        const n = (name: string) => Number(row?.[name] ?? 0);
        return {
          kind,
          left: n('left'),
          waits: { first: n('first'), ai: n('ai'), person: n('person') },
          out: n('out'),
          done: n('done'),
          disputed: n('disputed'),
        };
      }),
      ais: this.#aisAtWork(now),
      settings: this.settings(),
      days: this.#store.all(
        `SELECT date, kind, sum(answers) AS answers, sum(done) AS done FROM (
           SELECT date(sent_at / 1000, 'unixepoch') AS date, kind, 1 AS answers, 0 AS done
           FROM answers JOIN jobs ON jobs.id = answers.job_id WHERE test IS NULL
           UNION ALL
           SELECT date(decided_at / 1000, 'unixepoch'), kind, 0, 1
           FROM jobs WHERE state = 'confirmed' AND decided_at IS NOT NULL)
         GROUP BY date, kind ORDER BY date, kind`,
      ) as unknown as JobDay[],
      left: this.#left(),
      counts: this.#counts(),
    };
  }

  /** Whose AIs of two companies may confirm each other. */
  #owners(): string[] {
    return this.#store
      .all(
        `SELECT DISTINCT user_id FROM identities
         WHERE provider || ':' || account IN (SELECT value FROM json_each(?))`,
        JSON.stringify(this.#checksOwn),
      )
      .map(({ user_id }) => user_id as string);
  }

  #aisAtWork(now: number): AiWork[] {
    const out = this.#store.all(
      `SELECT company, kind, count(*) AS n,
         (leases.about IS NOT NULL OR (kind NOT IN ${CHECKED} AND answers > 0)) AS is_check
       FROM leases JOIN jobs ON jobs.id = leases.job_id
       WHERE expires_at > ? AND state = 'open' GROUP BY company, kind, is_check ORDER BY n DESC, kind`,
      now,
    );
    const sent = this.#store.all(
      `SELECT company, sum(sent_at > ?) AS n, max(sent_at) AS last_at
       FROM answers WHERE test IS NULL GROUP BY company`,
      now - DAY,
    );
    const owner = this.user(this.#owners()[0] ?? '');
    const settings = this.settings();
    return (Object.keys(COMPANIES) as Company[]).map((company) => {
      const ready =
        owner &&
        this.#first(
          `SELECT count(*) AS n, sum(iif(kind IN ${CHECKED}, about IS NULL, answers = 0)) AS first
           FROM jobs WHERE ${FITS}`,
          ...this.#fitting(owner, company, this.#allowed(owner, JOB_KINDS), settings, 0),
        );
      const first = Number(ready?.first ?? 0);
      const answered = sent.find((each) => each.company === company);
      return {
        company,
        now: out
          .filter((each) => each.company === company)
          .map(({ kind, n, is_check }) => ({
            kind: kind as JobKind,
            is_check: is_check === 1,
            n: Number(n),
          })),
        answers: Number(answered?.n ?? 0),
        last_at: answered ? Number(answered.last_at) : null,
        ready: { first, checks: Number(ready?.n ?? 0) - first },
      };
    });
  }

  #left(): JobsOverview['left'] {
    return one(this.#first("SELECT value FROM facts WHERE name = 'left'")?.value ?? '{}');
  }

  /** The last count of a day stays, because what was left cannot be worked out later. */
  #noteLeft(now: number) {
    const rows = this.#store.all(
      "SELECT kind, count(*) AS n FROM jobs WHERE state = 'open' GROUP BY kind",
    );
    const today = Object.fromEntries(rows.map(({ kind, n }) => [kind, n]));
    this.#note('left', { ...this.#left(), [new Date(now).toISOString().slice(0, 10)]: today });
  }

  #counts(): JobsAt[] {
    return one(this.#first("SELECT value FROM facts WHERE name = 'counts'")?.value ?? '[]');
  }

  #noteCounts(now: number) {
    const counts = this.#counts();
    const partOf = (at: number) => Math.floor(at / (6 * HOUR));
    if (partOf(counts.at(-1)?.at ?? 0) === partOf(now)) return;
    const rows = this.#store.all(
      "SELECT kind, state, count(*) AS n FROM jobs WHERE state IN ('open', 'confirmed') GROUP BY kind, state",
    );
    const of = (state: string) =>
      Object.fromEntries(
        rows.filter((row) => row.state === state).map(({ kind, n }) => [kind, Number(n)]),
      );
    this.#note('counts', [...counts, { at: now, open: of('open'), done: of('confirmed') }]);
  }

  /** The history of one person, and which jobs were tests. */
  volunteerWork(user: string, page: number): VolunteerWork[] {
    return this.#work(user, page).map((row) => {
      const { job_id: _, ...work } = workOf(row);
      return { ...work, test: row.test as TestGrade };
    });
  }

  #work(user: string, page: number): Row[] {
    return this.#store.all(
      `SELECT answers.*, jobs.kind, json_extract(jobs.payload, '$.problem') AS problem,
         coalesce(json_extract(jobs.payload, '$.question'), jobs.title) AS title
       FROM answers JOIN jobs ON jobs.id = answers.job_id
       WHERE user_id = ? ORDER BY sent_at DESC, answers.rowid DESC LIMIT ? OFFSET ?`,
      user,
      PAGE_SIZE,
      (page - 1) * PAGE_SIZE,
    );
  }
}

const agentJobOf = (row: Row): AgentJob => ({
  kind: row.kind as JobKind,
  is_review: row.about !== null,
  problem: row.problem as string | null,
  question: row.question as string,
  field: row.field as string | null,
});

const workOf = (row: Row): Work => ({
  job_id: row.job_id as string,
  problem: row.problem as string | null,
  kind: row.kind as JobKind,
  is_review: row.about !== null,
  title: row.title as string,
  company: row.company as Company,
  model: row.model as string | null,
  outcome: row.outcome as Outcome,
  sent_at: Number(row.sent_at),
});

function viewOf(row: Row): JobView {
  return {
    job: one(row.payload),
    // A test looks like any job that waits.
    state: row.state === 'known' ? 'open' : (row.state as JobState),
    answers: Number(row.answers),
    result: row.result ? one(row.result) : null,
    decided_at: row.decided_at === null ? null : Number(row.decided_at),
  };
}

type Remote<T> = {
  // biome-ignore lint/suspicious/noExplicitAny: any method of the desk fits.
  [K in keyof T]: T[K] extends (...args: infer A) => infer R ? (...args: A) => Promise<R> : any;
};
/** The desk as the pages see it, in another place and so only by promise. */
export type RemoteDesk = Remote<Desk>;

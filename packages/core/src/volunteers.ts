import type { JobKind } from './jobs.ts';

// What the portal tells the site's /admin about volunteers. Personal, so only behind its sign-in.

export const USERS = '/admin/users.json';
export const JOBS = '/admin/jobs.json';
/** Takes `JobSettings`, all of them at once. */
export const SETTINGS = '/admin/job-settings.json';
export const workPath = (user: string, page: number) => `/admin/users/${user}.json?page=${page}`;

export type WorkOutcome = 'waiting' | 'confirmed' | 'not_confirmed' | 'no_vote' | 'disputed';
/** How an answer to a job went whose answer we knew. Null for every real job. */
export type TestGrade = 'right' | 'wrong' | 'none' | null;

/** Answers of one person that are alike in all of this. */
export interface WorkCount {
  kind: JobKind;
  company: string;
  outcome: WorkOutcome;
  test: TestGrade;
  n: number;
  last_at: number;
}

export interface Volunteer {
  id: string;
  /** Such as `github:123`. We hold no names. */
  accounts: string[];
  /** Only of somebody who chose to be named beside a result. */
  name: string | null;
  joined_at: number;
  paused: boolean;
  /** Got enough test jobs right, so their answers decide. */
  trusted: boolean;
  /** Apps that are connected now, by the names they gave themselves. */
  agents: string[];
  /** Results found by their agents that a page shows. */
  results: number;
  work: WorkCount[];
}

export interface VolunteerWork {
  /** Null for a job about no single question. */
  problem: string | null;
  title: string;
  kind: JobKind;
  is_review: boolean;
  company: string;
  model: string | null;
  outcome: WorkOutcome;
  test: TestGrade;
  sent_at: number;
}

/** What one agent writes or finds, and another then checks. No test tells how good it is. */
export const CHECKED_KINDS: readonly JobKind[] = ['explain', 'source', 'passage'];

/** The jobs of one kind. Test jobs are never among them. */
export interface JobCount {
  kind: JobKind;
  /** Still to do, also when somebody has it now. */
  left: number;
  /** What those that are left wait for. Together they are `left`. */
  waits: {
    /** An answer, or another one after a check refused the last. */
    first: number;
    /** A second look that an AI of the owner can give. */
    ai: number;
    /** A second look that only somebody else's can give. */
    person: number;
  };
  /** Of those, how many somebody has now. */
  out: number;
  /** Answered, and agreed. */
  done: number;
  /** Stopped, because the answers do not agree. */
  disputed: number;
}

/** What the AIs of one company do, whoever runs them. */
export interface AiWork {
  company: string;
  /** Jobs that somebody's AI has now. */
  now: { kind: JobKind; is_check: boolean; n: number }[];
  /** Answers in the last 24 hours. */
  answers: number;
  last_at: number | null;
  /** Jobs that the owner's AI of this company would get. */
  ready: { first: number; checks: number };
}

export interface JobSettings {
  /** Kinds that nobody gets. */
  off: JobKind[];
  /** Before or after all others. The rest go in the order that the site gives them. */
  order: Partial<Record<JobKind, 'first' | 'last'>>;
  /** What AIs of a company do not get, by company. */
  withheld: Partial<Record<string, { answers: JobKind[]; checks: JobKind[] }>>;
}

export interface JobDay {
  /** In UTC, such as `2026-12-30`. */
  date: string;
  kind: JobKind;
  answers: number;
  done: number;
}

/** How many jobs were open and done at one time. Kinds with none are left out. */
export interface JobsAt {
  at: number;
  open: Partial<Record<JobKind, number>>;
  done: Partial<Record<JobKind, number>>;
}

export interface JobsOverview {
  /** When the list of jobs last came from the site. */
  synced_at: number | null;
  kinds: JobCount[];
  ais: AiWork[];
  settings: JobSettings;
  /** Days without any answer are left out. The newest is last. */
  days: JobDay[];
  /** How many jobs were left at the end of each day, by kind. Kept since 2026-12-30. */
  left: Record<string, Partial<Record<JobKind, number>>>;
  /** One count for every six hours, the newest last. Kept since 2027-01-02. */
  counts: JobsAt[];
}

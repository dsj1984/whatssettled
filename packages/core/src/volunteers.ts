import type { JobKind } from './jobs.ts';

// What the portal tells the site's /admin about volunteers. Personal, so only behind its sign-in.

export const USERS = '/admin/users.json';
export const JOBS = '/admin/jobs.json';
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

/** The jobs of one kind. Test jobs are never among them. */
export interface JobCount {
  kind: JobKind;
  /** Still to do, also when somebody has it now. */
  left: number;
  /** Of those, how many have an answer that waits for another person's. */
  begun: number;
  /** Of those, how many somebody has now. */
  out: number;
  /** Answered, and agreed. */
  done: number;
  /** Stopped, because the answers do not agree. */
  disputed: number;
}

/** Jobs of one kind that one person's app has now, or that a person copied when `app` is null. */
export interface JobsOut {
  user: string;
  app: string | null;
  company: string;
  kind: JobKind;
  n: number;
  /** When the last of them goes back to the others. */
  until: number;
}

export interface JobDay {
  /** In UTC, such as `2026-12-30`. */
  date: string;
  kind: JobKind;
  answers: number;
  done: number;
}

export interface JobsOverview {
  /** When the list of jobs last came from the site. */
  synced_at: number | null;
  kinds: JobCount[];
  out: JobsOut[];
  /** Days without any answer are left out. The newest is last. */
  days: JobDay[];
  /** How many jobs were left at the end of each day, by kind. Kept since 2026-12-30. */
  left: Record<string, Partial<Record<JobKind, number>>>;
}

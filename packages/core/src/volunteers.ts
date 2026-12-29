import type { JobKind } from './jobs.ts';

// What the portal tells the site's /admin about volunteers. Personal, so only behind its sign-in.

export const USERS = '/admin/users.json';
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
  problem: string;
  title: string;
  kind: JobKind;
  is_review: boolean;
  company: string;
  model: string | null;
  outcome: WorkOutcome;
  test: TestGrade;
  sent_at: number;
}

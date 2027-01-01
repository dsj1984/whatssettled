import type { JobKind } from './jobs.ts';

/** One job that a volunteer's agent has now, or had last. It never says whose agent. */
export interface AgentJob {
  kind: JobKind;
  /** Whether it checks what another agent found or wrote. */
  is_review: boolean;
  /** Null for a job about no single question. */
  problem: string | null;
  /** In one plain line, or the title where we have no such line. */
  question: string;
  /** Its first whole field, such as `mathematics`. Null for a job about no field. */
  field: string | null;
}

/** `jobs` holds no more than this. */
export const MOST_AT_WORK = 24;

/** What volunteers' agents do right now. The portal answers with it at /now.json. */
export interface AtWork {
  agents: number;
  /** How many of them are in each whole field, such as `mathematics`. */
  fields: Record<string, number>;
  /** Some of the jobs they have, the newest first. */
  jobs: AgentJob[];
  /** The job that was finished last, for when nobody works. */
  last: AgentJob | null;
}

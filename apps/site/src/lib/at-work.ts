import type { AgentJob, AtWork } from '@whatssettled/core/at-work';

const DOES: Record<AgentJob['kind'], string> = {
  claim: 'Checking a proof for',
  year: 'Finding the year of',
  news: 'Looking for news on',
  explain: 'Explaining',
  source: 'Looking for a list of questions:',
  passage: 'Looking for open questions in',
};

const doing = ({ kind, is_review }: AgentJob) =>
  !is_review
    ? DOES[kind]
    : kind === 'explain'
      ? 'Checking an explanation of'
      : kind === 'source'
        ? 'Checking a list of questions:'
        : kind === 'passage'
          ? 'Checking an open question from'
          : 'Double-checking';

export interface Line {
  verb: string;
  job: AgentJob;
  /** Whether the job is done. */
  isOver?: boolean;
}

/** What the home page says one after another. Between two jobs, it is the one just finished. */
export function linesOf({ jobs, last }: AtWork): Line[] {
  if (jobs.length > 0) return jobs.map((job) => ({ verb: doing(job), job }));
  return last ? [{ verb: 'Last finished:', job: last, isOver: true }] : [];
}

export const countOf = (agents: number): string =>
  `${agents.toLocaleString('en-US')} ${agents === 1 ? 'agent' : 'agents'} at work`;

/** One dot for each agent while they can be counted. Then ever fewer more, up to a full circle. */
export const dotsFor = (agents: number): number =>
  Math.min(agents, 24, 3 + Math.round(Math.sqrt(Math.max(0, agents - 3))));

import type { Job } from '@whatssettled/core/jobs';
import type { Answer, ClaimAnswer, YearAnswer } from './answers.ts';

// Jobs whose answer somebody else gave already. They are mixed in with the real ones, and whoever
// gets enough of them right is believed on the others. See ADR 0018.

export type Known = { verdict: 'full' | 'no' } | { year: number };
export interface Sample {
  job: Job;
  known: Known;
}
/** `none`: the agent could not tell, which is honest and counts neither way. */
export type Grade = 'right' | 'wrong' | 'none';

/**
 * So many right answers before somebody is believed, and this share of the newest ones. Enough of
 * them that a careful agent, with nine of ten right, does not fall below it by bad luck.
 */
export const NEEDED = 3;
export const SHARE = 0.75;
export const NEWEST = 60;
/** At least half of these must be right too, so that somebody who turns careless is seen soon. */
export const LATEST = 20;
/** After so many tests with most of them wrong, somebody gets no jobs for a week. */
export const ENOUGH_TESTS = 6;
/** How often a job is one of these, before somebody is believed and after. */
export const OFTEN = 0.5;
export const SELDOM = 0.1;

const isClose = (year: number | null | undefined, known: number) =>
  year != null && Math.abs(year - known) <= 1;

/** Says itself that it could not tell. Its sender learns that at once, as with a real job. */
export const isUnsure = (answer: Answer): boolean =>
  'verdict' in answer
    ? answer.verdict === 'unsure'
    : 'result' in answer && (answer.result === 'not_found' || answer.result === 'cannot');

export function grade(known: Known, answer: Answer): Grade {
  if ('verdict' in known) {
    const { verdict } = answer as ClaimAnswer;
    if (verdict === 'unsure') return 'none';
    // Where people said "no", an agent that sees a part of the question answered saw the gap too.
    return (verdict === 'full') === (known.verdict === 'full') ? 'right' : 'wrong';
  }
  const { result, year_announced, year_published } = answer as YearAnswer;
  if (result !== 'year') return 'none';
  const { year } = known;
  return isClose(year_announced, year) || isClose(year_published, year) ? 'right' : 'wrong';
}

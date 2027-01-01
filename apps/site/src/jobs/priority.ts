import type { Job } from '@whatssettled/core';

// Which job an agent gets next. Work that somebody began goes before all of this, because a
// second answer finishes it. See "Order of the jobs" in ADR 0018.

/** So many of a kind are done before anything of the next priority. */
const FIRST_NEWS = 100;
const FIRST_PROOFS = 300;
const FIRST_EXPLAINED = 1000;
const FIRST_SOURCES = 400;
/** Pages this far up in the order "Suggested" are read most. */
const WELL_KNOWN = 3000;

/**
 * 1: could change today what a well-known page says, or bring many questions at once.
 * 2: fills a gap on a page that many read, checks a proof, or looks for more sources or questions.
 * 3: the same for the other pages.
 * 4: the year on a page that few look for, such as an element that was never one.
 */
function priorityOf({ kind }: Job, nth: number, place: number): number {
  if (kind === 'source') return nth < FIRST_SOURCES ? 1 : 2;
  if (kind === 'passage') return 2;
  if (kind === 'news') return nth < FIRST_NEWS ? 1 : 2;
  if (kind === 'claim') return nth < FIRST_PROOFS ? 2 : 3;
  if (kind === 'explain') return nth < FIRST_EXPLAINED ? 2 : 3;
  return place < WELL_KNOWN ? 2 : 4;
}

/** Takes the jobs with the most useful of each kind first, and leaves them in that order. */
export function withPriority(jobs: readonly Job[], places: ReadonlyMap<string, number>): Job[] {
  const seen = new Map<string, number>();
  return jobs.map((job) => {
    const nth = seen.get(job.kind) ?? 0;
    seen.set(job.kind, nth + 1);
    const place = places.get(job.problem ?? '') ?? Number.POSITIVE_INFINITY;
    return { ...job, priority: priorityOf(job, nth, place) };
  });
}

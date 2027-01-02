import type { JobsOverview } from '@whatssettled/core/volunteers';
import { expect, it } from 'vitest';
import { daysOf, pointsOf } from './jobs.ts';

const overview: JobsOverview = {
  synced_at: null,
  kinds: [
    {
      kind: 'claim',
      left: 7,
      waits: { first: 7, ai: 0, person: 0 },
      out: 0,
      done: 4,
      disputed: 0,
    },
  ],
  ais: [],
  settings: { off: [], order: {}, withheld: {} },
  days: [
    { date: '2026-12-29', kind: 'claim', answers: 4, done: 1 },
    { date: '2026-12-29', kind: 'year', answers: 2, done: 0 },
  ],
  left: { '2026-12-30': { claim: 10, year: 5 }, '2027-01-02': { claim: 9 } },
  counts: [{ at: Date.UTC(2027, 0, 2, 3), open: { claim: 8, year: 4 }, done: { claim: 3 } }],
};

it('adds up each day, for all kinds or one, the newest first', () => {
  expect(daysOf(overview)).toEqual([
    { date: '2027-01-02', answers: 0, done: 0, left: 9 },
    { date: '2026-12-30', answers: 0, done: 0, left: 15 },
    { date: '2026-12-29', answers: 6, done: 1, left: null },
  ]);
  expect(daysOf(overview, 'year')).toEqual([
    { date: '2027-01-02', answers: 0, done: 0, left: 0 },
    { date: '2026-12-30', answers: 0, done: 0, left: 5 },
    { date: '2026-12-29', answers: 2, done: 0, left: null },
  ]);
});

it('follows open and done jobs: first by day, then by the counts we keep, and up to now', () => {
  const now = Date.UTC(2027, 0, 2, 5);
  expect(pointsOf(overview, 'claim', now)).toEqual([
    { at: Date.UTC(2026, 11, 31), open: 10, done: 1 },
    { at: Date.UTC(2027, 0, 2, 3), open: 8, done: 3 },
    { at: now, open: 7, done: 4 },
  ]);
  const all = pointsOf(overview, '', now);
  expect(all.slice(-3).map(({ open }) => open)).toEqual([15, 12, 7]);
  expect(all.map(({ at }) => at)).toEqual(all.map(({ at }) => at).toSorted((a, b) => a - b));
  // Before the portal counted them, only the number of all kinds together is known.
  expect(all[0]).toEqual({ at: Date.UTC(2026, 11, 29, 6, 48), open: 5386, done: 0 });
});

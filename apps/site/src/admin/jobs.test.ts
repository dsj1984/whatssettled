import type { JobsOverview } from '@whatssettled/core/volunteers';
import { expect, it } from 'vitest';
import { daysOf } from './jobs.ts';

const overview: JobsOverview = {
  synced_at: null,
  kinds: [],
  ais: [],
  settings: { off: [], order: {}, withheld: {} },
  days: [
    { date: '2026-12-29', kind: 'claim', answers: 4, done: 1 },
    { date: '2026-12-29', kind: 'year', answers: 2, done: 0 },
  ],
  left: { '2026-12-30': { claim: 10, year: 5 } },
};

it('adds up each day, for all kinds or one, the newest first', () => {
  expect(daysOf(overview)).toEqual([
    { date: '2026-12-30', answers: 0, done: 0, left: 15 },
    { date: '2026-12-29', answers: 6, done: 1, left: null },
  ]);
  expect(daysOf(overview, 'year')).toEqual([
    { date: '2026-12-30', answers: 0, done: 0, left: 5 },
    { date: '2026-12-29', answers: 2, done: 0, left: null },
  ]);
});

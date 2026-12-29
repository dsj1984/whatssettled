import { confidenceOf, ENOUGH_CONFIDENCE, guess } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { guessesFrom } from './record.ts';
import { emptyYearState, type YearGuess, type YearState } from './state.ts';

const URL = 'https://example.org/history';
const found = (more: Partial<YearGuess> = {}): YearGuess => ({
  best: 1994,
  earliest: 1993,
  latest: 1994,
  basis: 'stated',
  evidence: 'stated',
  quotes: [
    { url: URL, quote: 'Proved in 1994.', confirmed: true },
    { url: URL, quote: 'Not there.', confirmed: false },
    { url: 'note:P1', quote: 'Our own note.', confirmed: true },
  ],
  note: '',
  stage: 'years',
  ...more,
});
const HINT = found({ evidence: 'hint', best: 1950, earliest: 1950, latest: 1960 });
const stateOf = (guesses: YearGuess[], more: Partial<YearState['results'][number]> = {}) => ({
  ...emptyYearState(),
  results: [
    {
      problem_id: 'P1',
      prompt_version: 'years-1',
      blind: false,
      guesses,
      failed: '',
      usd: 0.01,
      ...more,
    },
  ],
});
const start = { rows: [], problems: new Set(['P1']), now: new Date('2026-12-29T03:00:00Z') };

it('keeps the guess with the best evidence, and the passages that code found', () => {
  const [row, ...others] = guessesFrom(stateOf([found(), HINT]), start);
  expect(others).toEqual([]);
  expect(guess.parse(row)).toMatchObject({
    best: 1994,
    earliest: 1993,
    confidence: confidenceOf('stated'),
    quotes_json: [{ url: URL, quote: 'Proved in 1994.' }],
  });
});

it('trusts a stated year enough for a chart, and a hint not', () => {
  expect(confidenceOf('stated')).toBeGreaterThanOrEqual(ENOUGH_CONFIDENCE);
  expect(confidenceOf('stated')).toBeLessThan(100);
  expect(confidenceOf('hint')).toBeLessThan(ENOUGH_CONFIDENCE);
});

it.each([
  ['a graded question', stateOf([found()], { blind: true })],
  ['no year', stateOf([found({ best: null, earliest: null, latest: null })])],
  ['a year to come', stateOf([found({ best: 2031, latest: 2031 })])],
  ['a problem that is gone', stateOf([found()], { problem_id: 'P9' })],
])('makes no row of %s', (_, state) => {
  expect(guessesFrom(state, start)).toEqual([]);
});

it('widens a range that leaves out its own best guess', () => {
  const [row] = guessesFrom(stateOf([found({ earliest: 1995, latest: null })]), start);
  expect(row).toMatchObject({ earliest: 1994, latest: 1994 });
});

it('changes nothing the second time, and leaves a stronger guess of someone else', () => {
  const state = stateOf([HINT]);
  const rows = guessesFrom(state, start);
  const later = { ...start, rows, now: new Date('2027-01-05T00:00:00Z') };
  expect(guessesFrom(state, later)).toEqual(rows);
  const theirs = rows.map((row) => ({
    ...row,
    evidence: 'stated' as const,
    confidence: confidenceOf('stated'),
    prompt_version: 'volunteer-1',
  }));
  expect(guessesFrom(state, { ...start, rows: theirs })).toEqual(theirs);
});

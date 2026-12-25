import type { Run, Source } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import { must } from './dataset.ts';
import {
  fieldsBySource,
  healthOf,
  LEVEL_OF,
  sourceStatuses,
  sourcesRead,
  summaryOf,
} from './source-health.ts';
import { states } from './testing.ts';

const [template] = states.data.runs;
const base = must(states.sources, 'example-registry');
const source: Source = { ...base, state: 'live', stale_after_h: 48 };

function runs(...outcomes: [Run['outcome'], day: number][]): Run[] {
  if (!template) throw new Error('The test data has no run.');
  return outcomes.map(([outcome, day]) => {
    const at = `2027-01-0${day}T05:00:00Z`;
    return { ...template, outcome, started_at: at, finished_at: at };
  });
}
const health = (list: Run[], each = source) => healthOf(each, list, '2027-01-05T00:00:00Z').health;

describe('healthOf', () => {
  it('counts a check without news, and one that left out a few items, as good', () => {
    expect(health(runs(['unchanged', 4]))).toBe('good');
    expect(health(runs(['partial', 4], ['failed', 3]))).toBe('good');
  });

  it('judges each source against its own limit', () => {
    expect(health(runs(['ok', 2]))).toBe('late');
    expect(health(runs(['ok', 2]), { ...source, stale_after_h: 384 })).toBe('good');
  });

  it('says what went wrong last time, until the data is too old', () => {
    expect(health(runs(['failed', 4], ['ok', 3]))).toBe('failed');
    expect(health(runs(['held', 4], ['ok', 3]))).toBe('held');
    expect(health(runs(['failed', 4], ['ok', 1]))).toBe('late');
  });

  it('does not call a source late that was never read, or that we stopped reading', () => {
    expect(health([])).toBe('unread');
    expect(health(runs(['failed', 4]))).toBe('failed');
    expect(health(runs(['ok', 1]), { ...source, state: 'retired' })).toBe('retired');
  });
});

it('counts the current records of a source, and those that a page uses', () => {
  const all = sourceStatuses(states);
  expect(all.map(({ source: { state } }) => state)).not.toContain('hidden');
  for (const { records, used } of all) expect(used).toBeLessThanOrEqual(records);
  expect(all.some(({ used }) => used > 0)).toBe(true);
});

it('sums up without the sources that we stopped reading', () => {
  expect(summaryOf(['good', 'good', 'retired'])).toBe('All 2 sources are up to date');
  expect(summaryOf(['good', 'late', 'held', 'retired'])).toBe('1 of 3 sources are up to date');
});

it('counts the sources that the Sources page speaks of', () => {
  const all = sourceStatuses(states).map(({ health }) => health);
  expect(summaryOf(all)).toContain(`${sourcesRead(states)} sources are`);
});

it('gives red only to a source without a recent good check', () => {
  const level = (list: Run[]) => LEVEL_OF[health(list)];
  expect(level(runs(['unchanged', 4]))).toBe('green');
  expect(level(runs(['failed', 4], ['ok', 3]))).toBe('yellow');
  expect(level(runs(['held', 4], ['ok', 3]))).toBe('yellow');
  expect(level(runs(['failed', 4], ['ok', 1]))).toBe('red');
  expect(level([])).toBe('red');
  expect(LEVEL_OF.retired).toBeNull();
});

it('names the whole fields that a source speaks about', () => {
  const fields = fieldsBySource(states);
  expect(fields.get('formal-conjectures')?.[0]).toBe('mathematics');
  for (const id of [...fields.values()].flat()) expect(states.fields.get(id)?.parent_id).toBeNull();
});

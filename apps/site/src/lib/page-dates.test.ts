import { expect, it } from 'vitest';
import { SAMPLE_AS_OF } from '../fixtures/sample.ts';
import { buildStates } from '../fixtures/states.ts';
import { indexDataset } from './dataset.ts';
import { checksOf, sourceChecks } from './page-dates.ts';
import { pageOf, states } from './testing.ts';

it('counts a held run as no check, and leaves out our own notes', () => {
  const checks = sourceChecks(states);
  // Its second run was held, a minute after the first.
  expect(checks['example-registry']?.at).toBe(new Date(SAMPLE_AS_OF).toISOString());
  for (const { id } of states.data.sources.filter(({ kind }) => kind === 'curated')) {
    expect(checks).not.toHaveProperty(id);
  }
});

it('puts the source that was checked longest ago first', () => {
  const checks = {
    a: { name: 'A', at: '2027-01-03T00:00:00Z' },
    b: { name: 'B', at: '2027-01-01T00:00:00Z' },
  };
  expect(checksOf(checks, ['a', 'b', 'curated']).map(({ name }) => name)).toEqual(['B', 'A']);
});

it('names the sources of a page and no others', () => {
  const { sources } = pageOf('P903').dates;
  expect(sources).toContain('example-registry');
  expect(sources.length).toBeLessThan(states.data.sources.length);
});

it('moves the last change when a source says something new, and not when it was only checked', () => {
  const data = buildStates();
  const [run] = data.runs;
  const statement = data.statements.find(({ problem_id }) => problem_id === 'P903');
  const position = data.positions.find(({ statement_id }) => statement_id === statement?.id);
  if (!run || !position) throw new Error('The test data has changed.');
  const later = '2027-02-01T00:00:00.000Z';
  const lastChanged = () => {
    const index = indexDataset(data, { asOf: later, sample: true });
    return pageOf('P903', index).dates.lastChanged;
  };
  const before = lastChanged();
  data.runs.push({ ...run, started_at: later, finished_at: later, outcome: 'unchanged' });
  expect(lastChanged()).toBe(before);
  position.observed_at = later;
  expect(lastChanged()).toBe(later);
});

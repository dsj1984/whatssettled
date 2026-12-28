import { expect, it } from 'vitest';
import { must } from './dataset.ts';
import { activeProblems } from './lists.ts';
import { missingParts, pageHealth, stateOf } from './page-health.ts';
import { seriesOf } from './series.ts';
import { pageOf, states } from './testing.ts';

const healthOf = (id: string) => pageHealth(states, must(states.problems, id), pageOf(id));

it('tells the three types of page apart', () => {
  expect(healthOf('P7').type).toBe('question');
  expect(healthOf('P941').type).toBe('finding');
  const entry = activeProblems(states).find((problem) => seriesOf(states, problem) > 0);
  expect(healthOf(entry?.id ?? '').type).toBe('entry');
});

it('is complete only with every part that its type needs', () => {
  const question = { type: 'question', isOutdated: false } as const;
  expect(stateOf({ ...question, has: ['asked', 'explained', 'implications'] })).toBe('complete');
  expect(stateOf({ ...question, has: ['asked', 'line'] })).toBe('partial');
  // The short line is a bonus, so alone it leaves the page bare.
  expect(stateOf({ ...question, has: ['line', 'result'] })).toBe('bare');
  expect(missingParts({ type: 'entry', has: ['asked'] })).toEqual(['implications', 'result']);
});

it('does not call a page complete whose text describes an earlier statement', () => {
  const has = ['asked', 'explained', 'implications'] as const;
  expect(stateOf({ type: 'question', has, isOutdated: true })).toBe('partial');
});

it('counts the text that the entries of a collection share, but never in medicine', () => {
  const entries = activeProblems(states).filter((problem) => seriesOf(states, problem) > 0);
  const shared = entries.filter(({ id }) => pageOf(id).collection !== null);
  expect(shared.length).toBeGreaterThan(0);
  for (const { id } of shared) {
    expect(healthOf(id).has).toContain('implications');
    expect(healthOf(id).isHeld).toBe(false);
  }
});

it('says when a page waits for a medical reader, and what it is made from', () => {
  expect(healthOf('P949').isHeld).toBe(true);
  expect(healthOf('P7').isHeld).toBe(false);
  const { updated, sources } = healthOf('P7');
  expect(updated).toBe(pageOf('P7').dates.lastChanged);
  expect(sources).toEqual(pageOf('P7').dates.sources);
});

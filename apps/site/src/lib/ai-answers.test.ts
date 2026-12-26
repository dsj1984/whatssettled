import { expect, it } from 'vitest';
import { aiAnswers, monthName, monthsBetween, waitsOf } from './ai-answers.ts';
import { states } from './testing.ts';

const ai = aiAnswers(states);

it('counts only answers that no other list calls open', () => {
  expect(ai.answers).toHaveLength(5);
  expect(ai.contested).toBe(1);
  expect(ai.answers.map(({ askedIn }) => askedIn)).not.toContain(1859);
});

it('counts every claim once, and keeps the kinds of check apart', () => {
  // Six with a position, of which one is disputed by another list, and three without.
  expect(ai.claims).toMatchObject({ count: 9, byComputer: 5, byOthers: 7, unchecked: 1 });
});

it('puts a claim in its month, and one with only a year in none', () => {
  const months = new Map(ai.claims.byMonth.map((each) => [each.month, each]));
  expect(ai.claims.first).toBe('2025-10');
  expect(months.get('2025-11')).toMatchObject({ count: 2, part: 1, middle: 0 });
  expect(months.get('2025-12')).toMatchObject({ count: 5, part: 4, middle: 1 });
  expect(ai.claims.withoutMonth).toBe(1);
});

it('counts the claims of each branch', () => {
  expect(ai.claims.byBranch).toEqual([
    { branch: 'Number theory', count: 7, byComputer: 5, byOthers: 5 },
    { branch: 'Combinatorics', count: 2, byComputer: 0, byOthers: 2 },
  ]);
});

it('never takes papers for questions, and counts the work of agents apart', () => {
  expect(ai.release).toEqual({ papers: 2, topics: 1, claims: 1 });
  // Neither a known result nor a problem of Erdős.
  expect(ai.agents).toEqual({ count: 2, sequences: 1 });
});

it('compares with the list that dates all its answers', () => {
  expect(ai.compared).toMatchObject({ count: 1, withAi: 1 });
});

it('knows a wait only where both years are on record', () => {
  expect(waitsOf(ai.answers).map(({ from, to }) => to - from)).toEqual([5, 45, 75, 24]);
});

it('counts months across a year', () => {
  expect(monthsBetween('2025-11', '2026-02')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  expect(monthsBetween('2026-02', '2025-11')).toEqual([]);
  expect(monthName('2025-10-04')).toBe('October 2025');
  expect(monthName('2025')).toBe('2025');
});

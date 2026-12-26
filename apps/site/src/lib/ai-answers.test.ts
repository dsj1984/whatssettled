import { expect, it } from 'vitest';
import { aiAnswers, monthName, monthsBetween, waitsOf } from './ai-answers.ts';
import { states } from './testing.ts';

const ai = aiAnswers(states);

it('counts only answers that no other list calls open', () => {
  expect(ai.answers).toHaveLength(5);
  expect(ai.contested).toBe(1);
  expect(ai.answers.map(({ askedIn }) => askedIn)).not.toContain(1859);
});

it('puts an answer in its month, and one with only a year in none', () => {
  const counts = new Map(ai.byMonth.map(({ month, count }) => [month, count]));
  expect(ai.first).toBe('2025-10');
  expect(counts.get('2025-10')).toBe(1);
  expect(counts.get('2025-11')).toBe(0);
  expect(counts.get('2025-12')).toBe(3);
  expect(ai.withoutMonth).toBe(1);
});

it('counts unchecked claims apart from the answers', () => {
  expect(ai.unchecked).toBe(3);
  const counts = new Map(ai.uncheckedByMonth.map(({ month, count }) => [month, count]));
  expect([counts.get('2025-11'), counts.get('2025-12')]).toEqual([1, 2]);
});

it('says who checked the answers of each branch', () => {
  expect(ai.byBranch).toEqual([
    { branch: 'Number theory', count: 3, checked: [3, 0, 0] },
    { branch: 'Combinatorics', count: 2, checked: [0, 1, 1] },
  ]);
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

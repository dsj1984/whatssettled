import { expect, it } from 'vitest';
import { states } from './testing.ts';
import { countByYears, longestWaits, middleWait, waitsBySubject, yearsOf } from './waits.ts';

const waits = waitsBySubject(states);
const of = (subject: string) => waits.get(subject) ?? [];

it('counts a wait only where both years are on record', () => {
  // Decades do not give a number of years.
  expect(of('Physics').map(yearsOf)).toEqual([100, 33]);
  // Neither an answer older than its question nor one without a year.
  expect(of('Group theory')).toHaveLength(23);
  expect(of('Group theory').map(yearsOf)).toContain(0);
});

it('lets a drug without a decision wait until the day of the data', () => {
  const waiting = of('Medicine').filter(({ outcome }) => outcome === 'waiting');
  expect(waiting.map(({ title }) => title)).toEqual(['Waitline 2', 'Waitline 1']);
  expect(waiting.every(({ overdue }) => overdue)).toBe(true);
  expect(waiting.map(yearsOf)).toEqual([30, 17]);
});

it('picks the longest of each kind, oldest question first', () => {
  const picked = longestWaits(states);
  expect(picked.map(({ from }) => Math.floor(from))).toEqual([1916, 1965, 1968, 2003, 2009, 2011]);
  // A drug known to be off sale has waited longer, and is not shown as waiting.
  expect(picked.map(({ title }) => title)).not.toContain('Waitline 2');
});

it('finds the middle and the shape of a list of waits', () => {
  const some = [1, 3, 3, 9].map((years) => ({
    ...(of('Physics')[0] ?? expect.fail('no wait')),
    from: 2000,
    to: 2000 + years,
  }));
  expect(middleWait(some)).toBe(3);
  expect(middleWait(some.slice(1))).toBe(3);
  expect(middleWait(some.slice(0, 2))).toBe(2);
  expect(countByYears(some)).toEqual([0, 1, 0, 2, 0, 0, 0, 0, 0, 1]);
  expect(countByYears([])).toEqual([]);
});

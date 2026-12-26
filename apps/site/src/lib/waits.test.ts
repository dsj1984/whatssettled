import { expect, it } from 'vitest';
import { states } from './testing.ts';
import { countByYears, middleWait, waitsBySubject, yearsOf } from './waits.ts';

const waits = waitsBySubject(states);
const of = (subject: string) => waits.get(subject) ?? [];

it('counts a wait only where both years are on record', () => {
  // Decades do not give a number of years.
  expect(of('Physics').map(yearsOf)).toEqual([100, 33]);
  // Neither an answer older than its question nor one without a year.
  expect(of('Group theory')).toHaveLength(23);
  expect(of('Group theory').map(yearsOf)).toContain(0);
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

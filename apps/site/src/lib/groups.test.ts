import { expect, it } from 'vitest';
import { LEAST_IN_GROUP, sortIntoGroups } from './groups.ts';

const times = (n: number, ...keys: string[]) => Array.from({ length: n }, () => keys);

it('sorts an entry by the narrowest key that enough others share', () => {
  const keys = [
    ...times(LEAST_IN_GROUP, 'cats', 'mammals'),
    ...times(LEAST_IN_GROUP - 1, 'dogs', 'mammals'),
    ...times(1, 'seals', 'mammals'),
  ];
  const groups = sortIntoGroups(keys);
  expect(groups.slice(0, LEAST_IN_GROUP)).toEqual(Array(LEAST_IN_GROUP).fill('cats'));
  expect(groups.slice(LEAST_IN_GROUP)).toEqual(Array(LEAST_IN_GROUP).fill('mammals'));
});

it('puts what is left into one group', () => {
  expect(sortIntoGroups([['a', 'b'], ['c'], []])).toEqual(['the rest', 'the rest', 'the rest']);
});

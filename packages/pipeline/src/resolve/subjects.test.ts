import { expect, it } from 'vitest';
import { placesOfCode } from './subjects.ts';

const leaves = (code: string) => placesOfCode(code).map(({ rows }) => rows.at(-1)?.id);

it('files theoretical computer science in mathematics first, and in computer science too', () => {
  const both = ['mathematics/computer-science', 'computer-science/theory'];
  expect(leaves('msc:68')).toEqual(both);
  expect(leaves('2614')).toEqual(both);
  expect(new Set(placesOfCode('msc:68').map(({ tier }) => tier))).toEqual(new Set(['formal']));
  expect(leaves('msc:11')).toEqual(['mathematics/number-theory']);
});

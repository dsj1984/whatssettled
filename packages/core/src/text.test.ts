import { describe, expect, it } from 'vitest';
import { normalizeAlias, problemPath, slugify, statementPath } from './text.ts';

describe('normalizeAlias', () => {
  it.each([
    ['Erdős  #124', 'erdos 124'],
    ['Birch–Swinnerton-Dyer', 'birch swinnerton dyer'],
    ['  P = NP? ', 'p np'],
    ['Гипотеза Римана', 'гипотеза римана'],
  ])('reads %j as %j', (input, expected) => {
    expect(normalizeAlias(input)).toBe(expected);
  });
});

describe('slugify', () => {
  it.each([
    ["Goldbach's conjecture", 'goldbachs-conjecture'],
    ['Erdős 124', 'erdos-124'],
    ['∀∃', 'untitled'],
    [`${'a'.repeat(79)} b`, 'a'.repeat(79)],
  ])('turns %j into %j', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });
});

it('builds canonical paths', () => {
  const problem = { id: 'P7', slug: 'birch-swinnerton-dyer' };
  expect(problemPath(problem)).toBe('/p/P7-birch-swinnerton-dyer');
  expect(statementPath(problem, 'S21')).toBe('/p/P7-birch-swinnerton-dyer#S21');
});

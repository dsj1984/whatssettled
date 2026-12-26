import { describe, expect, it } from 'vitest';
import { normalizeAlias, problemPath, slugify, statementPath, titleCase } from './text.ts';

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

describe('titleCase', () => {
  it.each([
    ['Plasma and fusion', 'Plasma and Fusion'],
    ['AI in society', 'AI in Society'],
    ['The Sun and other stars', 'The Sun and Other Stars'],
    ['Archeology (arts and humanities)', 'Archeology (Arts and Humanities)'],
    ['K-theory', 'K-Theory'],
    ['Condensed Matter Physics', 'Condensed Matter Physics'],
  ])('writes %j as %j', (input, expected) => {
    expect(titleCase(input)).toBe(expected);
  });
});

it('builds canonical paths', () => {
  const problem = { id: 'P7', slug: 'birch-swinnerton-dyer' };
  expect(problemPath(problem)).toBe('/p/P7-birch-swinnerton-dyer');
  expect(statementPath(problem, 'S21')).toBe('/p/P7-birch-swinnerton-dyer#S21');
});

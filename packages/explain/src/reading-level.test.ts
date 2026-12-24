import { describe, expect, it } from 'vitest';
import { readingGrade, sentencesOf, syllables } from './reading-level.ts';

describe('syllables', () => {
  it.each([
    ['cat', 1],
    ['number', 2],
    ['make', 1],
    ['table', 2],
    ['equation', 3],
    ['mathematics', 4],
  ])('%s has %i', (word, count) => {
    expect(syllables(word)).toBe(count);
  });
});

describe('readingGrade', () => {
  it('puts simple text far below hard text', () => {
    expect(readingGrade('The cat sat on the mat. It was a big mat.')).toBeLessThan(2);
    expect(
      readingGrade(
        'Multidimensional generalizations necessitate considerably sophisticated methodological innovation.',
      ),
    ).toBeGreaterThan(16);
  });

  it('does not count names and explained terms as hard words', () => {
    const text = 'We ask what Mordell-Weil theory by Swinnerton-Dyer says about polynomials.';
    expect(readingGrade(text, ['Polynomial'])).toBeLessThan(readingGrade(text.toLowerCase()));
  });

  it('is zero for no text', () => {
    expect(readingGrade('')).toBe(0);
  });
});

describe('sentencesOf', () => {
  it('does not split decimals', () => {
    expect(sentencesOf('It is 2.5 long. Is it? Yes.')).toHaveLength(3);
  });
});

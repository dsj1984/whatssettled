import { describe, expect, it } from 'vitest';
import { DIMENSION_NAMES, dimensionsFor, isDimensionValue } from './dimensions.ts';
import { isClaimEffect, isPositionValue, vocabularyFor } from './vocab/index.ts';

describe('vocabulary', () => {
  it('accepts only words of the tier', () => {
    expect(isPositionValue('formal', 'proved')).toBe(true);
    expect(isPositionValue('formal', 'solved')).toBe(false);
    expect(isClaimEffect('formal', 'disproves')).toBe(true);
    expect(isClaimEffect('formal', 'repeats')).toBe(false);
  });

  it('has no word for right or wrong about a view, or for safe about a scheme', () => {
    expect(vocabularyFor('interpretive').positions).toEqual([
      'argued',
      // About a puzzle, such as how to read a script, and never about a view.
      'solved_unspecified',
      'stated_open',
    ]);
    expect(isPositionValue('security', 'safe')).toBe(false);
    expect(isPositionValue('security', 'proved')).toBe(false);
  });
});

describe('dimensions', () => {
  it('leaves out of mathematics what only a study can have', () => {
    const others = DIMENSION_NAMES.filter((name) => !dimensionsFor('formal').includes(name));
    expect(others).toEqual(['reproduced', 'retracted']);
  });

  it('has words for findings', () => {
    expect(isClaimEffect('empirical', 'reports')).toBe(true);
    expect(isClaimEffect('empirical', 'proves')).toBe(false);
    expect(isPositionValue('empirical', 'not_replicated')).toBe(true);
  });

  it('has words for computed results', () => {
    expect(isClaimEffect('computational', 'reports')).toBe(true);
    expect(isPositionValue('computational', 'not_reproduced')).toBe(true);
    expect(isPositionValue('computational', 'not_replicated')).toBe(false);
  });

  it('leaves proof-only dimensions out of other tiers', () => {
    expect(dimensionsFor('empirical')).not.toContain('machine_checked');
  });

  it('checks a value against its own dimension', () => {
    expect(isDimensionValue('machine_checked', 'passed')).toBe(true);
    expect(isDimensionValue('human_reviewed', 'passed')).toBe(false);
  });
});

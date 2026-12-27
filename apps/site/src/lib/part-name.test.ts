import type { Problem, Statement } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { plainName } from './part-name.ts';

const named = (
  sentence: string,
  main: Statement | null = null,
  featured_rank: number | null = null,
) =>
  plainName(
    { featured_rank } as Problem,
    { id: 'S1' } as Statement,
    main,
    new Map([['S1', sentence]]),
  );

it('leaves out the comparison with other parts, but no part of a formula', () => {
  expect(named('Every number up to $2^{71}$ reaches 1; larger ones are not covered.')).toBe(
    'Every number up to $2^{71}$ reaches 1.',
  );
  expect(named('The pair $(a; b)$ is finite.')).toBe('The pair $(a; b)$ is finite.');
});

it('keeps a name that a person chose, and that of the main part', () => {
  expect(named('Plain.', null, 1)).toBeNull();
  expect(named('Plain.', { id: 'S1' } as Statement)).toBeNull();
});

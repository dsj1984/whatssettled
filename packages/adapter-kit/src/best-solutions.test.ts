import { expect, it } from 'vitest';
import { countOf, readableNumber } from './best-solutions.ts';

it('writes numbers for readers', () => {
  expect(readableNumber('102183.505325')).toBe('102,183.5053');
  expect(readableNumber('-34902.0')).toBe('−34,902');
  expect(readableNumber('2712.999999999999')).toBe('2,713');
  expect(readableNumber('233')).toBe('233');
  expect(readableNumber('1.5e-07')).toBe('1.5e-07');
  expect(readableNumber('Infeasible')).toBe('Infeasible');
});

it('counts things', () => {
  expect(countOf(1, 'job')).toBe('1 job');
  expect(countOf(1464, 'choice')).toBe('1,464 choices');
});

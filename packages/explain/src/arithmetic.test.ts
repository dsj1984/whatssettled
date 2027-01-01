import { describe, expect, it } from 'vitest';
import { wrongSums } from './arithmetic.ts';

describe('wrongSums', () => {
  it.each([
    String.raw`883+1=2\times13\times17`,
    '2^{10}=1000',
    String.raw`1{,}001=7\cdot 11\cdot 17`,
    '100-1=9(10+2)',
    '5^2=25=4^2+10',
  ])('finds %s', (formula) => {
    expect(wrongSums(`First $7$, then $${formula}$.`)).toEqual([formula]);
  });

  it.each([
    String.raw`883+1=2\times2\times13\times17`,
    '1,001=7×11×13',
    '2^{2^3}+1=257',
    '-3+30=3^3',
    // Meant as written, in binary or on a clock.
    '1+1=0',
    '110+011=101',
    String.raw`4\cdot 9\equiv 1`,
    // More than this can judge.
    'n+1=25',
    String.raw`25\bmod 20=5`,
    '30!=40',
    '2^{2^{100}}=30',
    '2^10=1024',
    '20, 30=40',
    '(20=30',
  ])('leaves %s', (formula) => {
    expect(wrongSums(`So $${formula}$.`)).toEqual([]);
  });
});

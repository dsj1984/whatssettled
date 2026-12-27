import { expect, it } from 'vitest';
import { namesake } from './main-part.ts';

const named = (title: string, ...labels: string[]) =>
  namesake(
    title,
    labels.map((label) => ({ label })),
  )?.label ?? null;

it('finds the part with the name of the page, wherever it stands', () => {
  expect(named('Legendre’s conjecture', 'Bounded gap legendre', 'Legendre conjecture')).toBe(
    'Legendre conjecture',
  );
  expect(
    named('Collatz conjecture', 'Collatz conjecture of le two pow 71', 'Collatz conjecture'),
  ).toBe('Collatz conjecture');
  expect(named('Černý Conjecture', 'Cerny conjecture', 'Shitov upper bound')).toBe(
    'Cerny conjecture',
  );
  expect(
    named(
      "Catalan's conjecture and related Diophantine equations",
      'Catalans conjecture',
      'Pillais conjecture',
    ),
  ).toBe('Catalans conjecture');
});

it('does not guess', () => {
  expect(named('Perfect numbers', 'Euler form', 'Odd perfect number conjecture')).toBeNull();
  expect(named('Conjectures associated with A100474', 'Conjecture', 'Next semiprime')).toBeNull();
  expect(named('Periods of the Bell numbers modulo n', 'Bell period', 'Conjecture')).toBeNull();
  expect(
    named(
      'The Lovász–Plummer conjecture and Sheehan’s conjecture',
      'Lovasz plummer conjecture',
      'Sheehan conjecture',
    ),
  ).toBeNull();
  expect(named('Least m such that (k + 1) divides 2', 'Conjecture 1', 'Conjecture 2')).toBeNull();
});

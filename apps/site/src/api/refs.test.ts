import { expect, it } from 'vitest';
import { canonicalRef, problemFile, refKey } from './refs.ts';

it.each([
  ['p7', 'P7'],
  [' S21.v2 ', 'S21'],
  ['C340', 'C340'],
  ['ABC.abc', 'ABC.abc'],
  ['lean:ABC.abc', 'ABC.abc'],
  ['erdos:124', 'erdos-db:124'],
  ['Erdos: 124', 'erdos-db:124'],
  ['https://www.erdosproblems.com/124', 'erdos-db:124'],
  ['http://erdosproblems.com/124/', 'erdos-db:124'],
  ['lts:some-entry', 'left-to-solve:some-entry'],
  ['oeis:45', 'oeis:A000045'],
  ['https://oeis.org/A000045', 'oeis:A000045'],
  ['PALOMAR-2026-12-09-000007', 'palomar:PALOMAR-2026-12-09-000007'],
  [
    'https://palomar-registry.org/entry.html?id=PALOMAR-2026-12-09-000007&version=2',
    'palomar:PALOMAR-2026-12-09-000007',
  ],
  ['https://whatssettled.com/p/P7-any-slug', 'P7'],
  ['https://whatssettled.com/p/P7-any-slug#S21', 'S21'],
  ['https://whatssettled.com/api/v1/claims/C5', 'C5'],
  ['https://crescentmath.org/claim-index/#ci-0002', '//crescentmath.org/claim-index#ci-0002'],
  ['https://github.com/a/b/blob/main/C.lean#L4-L9', '//github.com/a/b/blob/main/C.lean'],
  ['Erdős Problem 329: Maximum Density', 'Erdős Problem 329: Maximum Density'],
])('writes %s as %s', (given, canonical) => {
  expect(canonicalRef(given)).toBe(canonical);
  // What is stored can be looked up again.
  expect(canonicalRef(canonical)).toBe(canonical);
});

it('gives everything a key, even when it has no letters or digits', () => {
  expect(refKey('Erdős–Straus')).toBe('erdos straus');
  expect(refKey('∞')).toBe('∞');
});

it('puts twenty problems in a file', () => {
  expect(['P1', 'P20', 'P21'].map(problemFile)).toEqual([0, 0, 1]);
});

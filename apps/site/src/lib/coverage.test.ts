import type { Source } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { AREAS, areaOf } from './areas.ts';
import { coverage, LEAST_OF_EACH, publisherOf, subjectCoverage } from './coverage.ts';
import { familyGroups, fieldGroups } from './lists.ts';
import { states } from './testing.ts';

const source = (id: string, home_url: string, upstream_id: string | null = null) =>
  [id, { ...([...states.sources.values()][0] as Source), id, home_url, upstream_id }] as const;

it('takes the lists of one publisher as one, and papers on a shared site as many', () => {
  const sources = new Map([
    source('guides', 'https://ies.ed.gov/wwc/guides'),
    source('programs', 'https://ies.ed.gov/wwc/programs'),
    source('library', 'https://leanprover-community.github.io/docs/'),
    source('topics', 'https://github.com/leanprover-community/mathlib4'),
    source('one-paper', 'https://doi.org/10.1/one'),
    source('other-paper', 'https://doi.org/10.1/other'),
    source('copy', 'https://copy.example', 'guides'),
  ]);
  const by = (id: string) => publisherOf(sources, id);
  expect(by('guides')).toBe(by('programs'));
  expect(by('library')).toBe(by('topics'));
  expect(by('one-paper')).not.toBe(by('other-paper'));
  expect(by('copy')).toBe(by('guides'));
});

it('counts a subject once, and as covered only with enough of all three', () => {
  const subjects = subjectCoverage(states);
  const ids = subjects.map(({ field }) => field);
  expect(new Set(ids).size).toBe(ids.length);
  // A field with parts is counted by its parts.
  expect(ids).toContain('mathematics/number-theory');
  expect(ids).not.toContain('mathematics');
  const { whole, areas } = coverage(states);
  expect(whole.subjects).toBe(subjects.length);
  // The test data has a field that no area lists.
  const placed = subjects.filter(({ field }) => areaOf(field));
  expect(areas.reduce((sum, area) => sum + area.subjects, 0)).toBe(placed.length);
  expect(areas.every(({ slug }) => AREAS.some((area) => area.slug === slug))).toBe(true);
  expect(whole.all).toBeLessThanOrEqual(Math.min(whole.open, whole.settled, whole.sources));
  for (const { publishers } of subjects)
    for (const count of publishers.values()) expect(count).toBeGreaterThanOrEqual(LEAST_OF_EACH);
});

it('calls open what the filter does', () => {
  const open = new Set(
    familyGroups(states).find(({ filter }) => filter.group === 'open')?.problems,
  );
  const lists = new Map(
    fieldGroups(states).map(({ filter, problems }) => [filter.field, problems]),
  );
  const subjects = subjectCoverage(states);
  for (const { field, open: count } of subjects)
    expect(count).toBe(lists.get(field)?.filter((problem) => open.has(problem)).length);
  // Not everything unsettled is open.
  const unsettled = subjects.map((each) => (lists.get(each.field)?.length ?? 0) - each.settled);
  expect(subjects.some(({ open: count }, i) => count < (unsettled[i] ?? 0))).toBe(true);
});

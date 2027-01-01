import { describe, expect, it } from 'vitest';
import { evidenceFile, evidenceParts } from './evidence.ts';
import { activeProblems } from './lists.ts';
import { headlineOf, leadStatements } from './status.ts';
import { statusOfRule } from './status-kinds.ts';
import { states } from './testing.ts';

const groups = evidenceParts(states).flatMap((part) => part.groups);
const file = evidenceFile(states);

/** The problems of one group, read as the browser reads them. */
function problemsIn(slug: string) {
  let row = 0;
  return (file[slug]?.rows ?? []).map((gap) => {
    row += gap;
    const problem = activeProblems(states)[row];
    if (!problem) throw new Error(`No problem ${row}`);
    return problem;
  });
}

describe('the groups of evidence', () => {
  it('has every retracted finding, and nothing else, among the retracted ones', () => {
    const isRetracted = (id: string) =>
      leadStatements(states, id).some(
        (part) => statusOfRule(headlineOf(states, part).headline_rule).slug === 'retracted',
      );
    const wanted = activeProblems(states).filter(({ id }) => isRetracted(id));
    expect(wanted.length).toBeGreaterThan(0);
    expect(problemsIn('retracted')).toEqual(wanted);
  });

  it('counts what its list shows, and links there', () => {
    expect(groups.length).toBeGreaterThan(3);
    for (const { slug, total, href } of groups) {
      expect(problemsIn(slug), slug).toHaveLength(total);
      expect(href).toBe(`/browse?evidence=${slug}`);
    }
  });

  it('shows an example with a short title, out of its own group', () => {
    const shown = groups.filter(({ example }) => example);
    expect(shown.length).toBeGreaterThan(0);
    for (const { slug, example } of shown) {
      expect(example?.title.length, slug).toBeLessThanOrEqual(62);
      const paths = problemsIn(slug).map(({ id }) => id);
      expect(
        paths.some((id) => example?.path.startsWith(`/p/${id}`)),
        slug,
      ).toBe(true);
    }
  });

  it('leaves out a group that has nothing', () => {
    expect(groups.filter(({ total }) => total === 0)).toEqual([]);
    expect(evidenceParts(states).filter((part) => part.groups.length === 0)).toEqual([]);
  });

  it('puts every group in one part of the page', () => {
    const filled = Object.keys(file).filter((slug) => problemsIn(slug).length > 0);
    expect(groups.map(({ slug }) => slug).toSorted()).toEqual(filled.toSorted());
  });
});

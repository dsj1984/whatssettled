import { describe, expect, it } from 'vitest';
import type { SiteIndex } from './dataset.ts';
import { must } from './dataset.ts';
import { isGoodForAi } from './good-for-ai.ts';
import { withGroups } from './lists.ts';
import { headlineOf, isOpen, leadStatements } from './status.ts';
import { states } from './testing.ts';

const listed = withGroups(states).find(({ path }) => path === 'with/good-for-ai')?.problems ?? [];

/** The same data, with every Lean statement read as this kind of question. */
function asking(question: string | null): SiteIndex {
  const record = { ...must(states.recordVersions, [...states.recordVersions.keys()][0] ?? '') };
  const recordVersions = new Map([['x', { ...record, fields_json: { question } }]]);
  const versionsByStatement = new Map(
    [...states.versionsByStatement].map(([id, versions]) => [
      id,
      versions.map((version) => ({ ...version, source_record_version_id: 'x' })),
    ]),
  );
  return { ...states, recordVersions, versionsByStatement };
}

describe('the filter "Good for AI"', () => {
  it('has open problems written in Lean, and only those', () => {
    expect(listed.length).toBeGreaterThan(0);
    const openInLean = states.data.problems.filter(
      (problem) =>
        problem.lifecycle === 'active' &&
        leadStatements(states, problem.id).some(
          (statement) =>
            isOpen(headlineOf(states, statement).headline_rule) &&
            states.versionsByStatement.get(statement.id)?.some(({ kind }) => kind === 'formal'),
        ),
    );
    expect(new Set(listed.map(({ id }) => id))).toEqual(new Set(openInLean.map(({ id }) => id)));
  });

  it('leaves out a settled problem, although it is written in Lean', () => {
    const settled = states.data.statements.find(
      (statement) =>
        statement.role === 'main' &&
        !isOpen(headlineOf(states, statement).headline_rule) &&
        states.versionsByStatement.get(statement.id)?.some(({ kind }) => kind === 'formal') &&
        leadStatements(states, statement.problem_id).length === 1,
    );
    expect(settled).toBeDefined();
    expect(listed.map(({ id }) => id)).not.toContain(settled?.problem_id);
  });

  it('leaves out questions that ask for a value', () => {
    const [problem] = listed;
    if (!problem) throw new Error('The fixtures have no such problem');
    expect(isGoodForAi(asking('yes_no'), problem)).toBe(true);
    expect(isGoodForAi(asking(null), problem)).toBe(true);
    expect(isGoodForAi(asking('value'), problem)).toBe(false);
  });
});

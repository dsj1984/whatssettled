import { isFiniteCase, type Problem, type Statement } from '@whatssettled/core';
import type { SiteIndex } from './dataset.ts';
import { headlineOf, isOpen, leadStatements } from './status.ts';

/**
 * Its question is written in Lean, so a computer can check an answer to it. Where the answer
 * is a value to find, Lean accepts any true one, such as the question said in other words.
 * A person then has to judge it, so those do not count.
 */
function isInLean(index: SiteIndex, statement: Statement): boolean {
  const formal = (index.versionsByStatement.get(statement.id) ?? []).findLast(
    ({ kind }) => kind === 'formal',
  );
  if (!formal) return false;
  const record = index.recordVersions.get(formal.source_record_version_id ?? '');
  return record?.fields_json.question !== 'value';
}

/** It is one test case from a list, such as the shortest tour through these cities. */
function isTestCase(index: SiteIndex, statement: Statement): boolean {
  return (index.versionsByStatement.get(statement.id) ?? []).some((version) =>
    isFiniteCase(version.source_record_version_id),
  );
}

/**
 * One of its main parts is open, and a computer can check an answer: the part is written in
 * Lean or is a test case, or AI readers found that a program could settle the problem.
 */
export function isGoodForAi(index: SiteIndex, problem: Problem): boolean {
  const open = leadStatements(index, problem.id).filter((statement) =>
    isOpen(headlineOf(index, statement).headline_rule),
  );
  if (open.length === 0) return false;
  return (
    index.computerCheckByProblem.has(problem.id) ||
    open.some((statement) => isInLean(index, statement) || isTestCase(index, statement))
  );
}

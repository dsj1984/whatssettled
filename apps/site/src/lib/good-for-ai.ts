import type { Problem, Statement } from '@whatssettled/core';
import type { SiteIndex } from './dataset.ts';
import { headlineOf, isOpen, leadStatements } from './status.ts';

/**
 * Its question is written in Lean, so a computer can check an answer to it. Where the answer
 * is a value to find, Lean accepts any true one, such as the question said in other words.
 * A person then has to judge it, so those do not count.
 */
function isCheckable(index: SiteIndex, statement: Statement): boolean {
  const formal = (index.versionsByStatement.get(statement.id) ?? []).findLast(
    ({ kind }) => kind === 'formal',
  );
  if (!formal) return false;
  const record = index.recordVersions.get(formal.source_record_version_id ?? '');
  return record?.fields_json.question !== 'value';
}

/** One of its main parts is open, and a computer can check an answer to that part. */
export function isGoodForAi(index: SiteIndex, problem: Problem): boolean {
  return leadStatements(index, problem.id).some(
    (statement) =>
      isOpen(headlineOf(index, statement).headline_rule) && isCheckable(index, statement),
  );
}

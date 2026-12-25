import type { Dataset, Statement, StatementVersion } from '@whatssettled/core';

/**
 * What a `¬` in front of a statement is. The registry puts it there when the answer is no,
 * and then the site says "disproved" about what follows it. Otherwise it belongs to the
 * statement, and "proved" includes it.
 */
export type MeaningOfNot = 'records_answer' | 'is_claimed';

/** For the model, so that its words fit the "proved" or "disproved" beside them. */
export const ABOUT_NOT: Readonly<Record<MeaningOfNot, string>> = {
  records_answer: 'The `¬` in front only records an answer. The problem is what follows it.',
  is_claimed: 'The `¬` in front is part of what the problem claims.',
};

/** The statements that a source calls disproved. */
export function refutedIn(data: Pick<Dataset, 'positions'>): ReadonlySet<string> {
  return new Set(
    data.positions.filter((row) => row.value === 'disproved').map((row) => row.statement_id),
  );
}

export function meaningOfNot(
  statement: Statement,
  version: StatementVersion,
  refuted: ReadonlySet<string>,
): MeaningOfNot | null {
  if (version.context_json.negated !== true) return null;
  return refuted.has(statement.id) ? 'records_answer' : 'is_claimed';
}

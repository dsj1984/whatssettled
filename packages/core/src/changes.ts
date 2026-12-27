import { shortHash } from './hash.ts';
import { settledInPapers } from './headline.ts';
import { compareText } from './json.ts';
import { currentPositions } from './positions.ts';
import type { Change, StatementStatus } from './records.ts';
import type { Dataset } from './tables.ts';

/** No claim is on record, whether or not a paper waits to be read. */
const isNothingFound = (rule: string) => rule === 'H13' || rule === 'H19';

/**
 * What to tell a reader who comes back: the headlines that differ from the last
 * run. A statement seen for the first time is not news, and neither is a new
 * wording of our own rules, unless a paper that settles the statement or a stronger
 * claim came in with it. That a paper waits to be read is not news either. `dataset` holds the last run's statuses and changes.
 */
export function deriveChanges(
  dataset: Dataset,
  statuses: readonly StatementStatus[],
  now: string,
): Change[] {
  const before = new Map(dataset.statement_status.map((row) => [row.statement_id, row]));
  const changed = statuses.filter((status) => {
    const known = before.get(status.statement_id);
    return (
      known !== undefined &&
      (known.rule_version === status.rule_version ||
        (status.headline_rule === 'H15' && known.headline_rule !== 'H15') ||
        (status.best_claim_id !== null && known.best_claim_id === null)) &&
      known.headline_text !== status.headline_text &&
      !(isNothingFound(known.headline_rule) && isNothingFound(status.headline_rule))
    );
  });
  if (changed.length === 0) return dataset.changes;

  // The newest thing anyone said about the statement is what changed its headline.
  const newest = new Map<string, { at: string; url: string }>();
  const consider = (statementId: string | undefined, at: string, url: string) => {
    if (statementId === undefined) return;
    const known = newest.get(statementId);
    if (!known || compareText(known.at, at) < 0) newest.set(statementId, { at, url });
  };
  for (const position of currentPositions(dataset)) {
    consider(position.statement_id, position.observed_at, position.source_url);
  }
  for (const [statement, { at, url }] of settledInPapers(dataset)) consider(statement, at, url);
  const statementOf = new Map(
    dataset.statement_versions.map((version) => [version.id, version.statement_id]),
  );
  const statementsOfClaim = new Map<string, string[]>();
  for (const { claim_id, statement_version_id } of dataset.claim_statements) {
    const statement = statementOf.get(statement_version_id);
    if (statement === undefined) continue;
    statementsOfClaim.set(claim_id, [...(statementsOfClaim.get(claim_id) ?? []), statement]);
  }
  for (const { claim_id, observed_at, source_url } of dataset.assertions) {
    for (const statement of statementsOfClaim.get(claim_id ?? '') ?? []) {
      consider(statement, observed_at, source_url);
    }
  }

  const added = changed.flatMap((status): Change[] => {
    const source = newest.get(status.statement_id);
    // Nothing supports the statement any more, so there is nothing to link to.
    if (!source) return [];
    const { statement_id, headline_text } = status;
    return [
      {
        id: `h_${shortHash(JSON.stringify([statement_id, now, headline_text]))}`,
        statement_id,
        at: now,
        kind: 'headline',
        before_text: before.get(statement_id)?.headline_text ?? null,
        after_text: headline_text,
        source_url: source.url,
      },
    ];
  });
  return [...dataset.changes, ...added];
}

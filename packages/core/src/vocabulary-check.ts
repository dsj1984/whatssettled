import type { Dataset } from './tables.ts';
import { isClaimEffect, isPositionValue, type Tier } from './vocab/index.ts';

/** The tier of each problem, from its fields. A problem without exactly one is left out. */
export function problemTiers(dataset: Dataset): Map<string, Tier> {
  const tierOfField = new Map(dataset.fields.map((field) => [field.id, field.tier]));
  const found = new Map<string, Set<Tier>>();
  for (const { problem_id, field_id } of dataset.problem_fields) {
    const tier = tierOfField.get(field_id);
    if (tier === undefined) continue;
    found.set(problem_id, (found.get(problem_id) ?? new Set()).add(tier));
  }
  const tiers = new Map<string, Tier>();
  for (const [problem, [first, second]] of found) {
    if (first !== undefined && second === undefined) tiers.set(problem, first);
  }
  return tiers;
}

/**
 * What the row schemas cannot check alone, because the allowed words depend on
 * the tier of the field. Returns one message for each problem found.
 */
export function vocabularyProblems(dataset: Dataset): string[] {
  const problems: string[] = [];
  const tiers = problemTiers(dataset);
  for (const { id } of dataset.problems) {
    if (!tiers.has(id)) problems.push(`${id} must have a field, and all its fields one tier`);
  }

  const tierOfStatement = new Map(
    dataset.statements.map((statement) => [statement.id, tiers.get(statement.problem_id)]),
  );
  for (const { id, statement_id, value } of dataset.positions) {
    const tier = tierOfStatement.get(statement_id);
    if (tier !== undefined && !isPositionValue(tier, value)) {
      problems.push(
        `Position ${id} has the value "${value}", which the ${tier} tier does not allow`,
      );
    }
  }

  const statementOfVersion = new Map(
    dataset.statement_versions.map((version) => [version.id, version.statement_id]),
  );
  for (const { claim_id, statement_version_id, effect } of dataset.claim_statements) {
    const tier = tierOfStatement.get(statementOfVersion.get(statement_version_id) ?? '');
    if (tier !== undefined && !isClaimEffect(tier, effect)) {
      problems.push(
        `${claim_id} has the effect "${effect}" on ${statement_version_id}, which the ${tier} tier does not allow`,
      );
    }
  }
  return problems;
}

import { type EvaluatedClaim, evaluateClaims } from './evaluate-claim.ts';
import type { StatementVersion } from './records.ts';
import type { Dataset } from './tables.ts';

export type ClaimResult = 'proves' | 'disproves' | 'independent' | 'reports';

export interface StatementClaim extends EvaluatedClaim {
  readonly result: ClaimResult;
  /** It was made about a formal wording that has since been replaced. */
  readonly earlier_wording: boolean;
}

export interface ClaimsOnStatements {
  /** Claims about the whole statement, whatever their state, by statement ID. */
  readonly whole: ReadonlyMap<string, readonly StatementClaim[]>;
  /** Statements with a live claim about part of them. */
  readonly partial: ReadonlySet<string>;
}

const RESULTS: readonly string[] = ['proves', 'disproves', 'independent', 'reports'];

/** Rows are not stored in this order, so whoever wants the newest wording has to compare. */
export function versionNumber(version: Pick<StatementVersion, 'id'>): number {
  return Number(version.id.slice(version.id.indexOf('.v') + 2));
}

/** Connects every evaluated claim to the statements it is about. */
export function claimsOnStatements(dataset: Dataset): ClaimsOnStatements {
  const evaluated = evaluateClaims(dataset);
  const versions = new Map(dataset.statement_versions.map((version) => [version.id, version]));
  const kindOf = new Map(dataset.claims.map((claim) => [claim.id, claim.kind]));

  // A proof of a wording that was shown to mean something else proves nothing here.
  const misstated = new Set(
    dataset.claim_statements
      .filter(
        (link) =>
          kindOf.get(link.claim_id) === 'fidelity' &&
          evaluated.get(link.claim_id)?.state === 'refuted' &&
          versions.get(link.statement_version_id)?.kind === 'formal',
      )
      .map((link) => link.statement_version_id),
  );
  const newestFormal = new Map<string, number>();
  for (const version of dataset.statement_versions) {
    if (version.kind !== 'formal') continue;
    const known = newestFormal.get(version.statement_id) ?? 0;
    newestFormal.set(version.statement_id, Math.max(known, versionNumber(version)));
  }

  const whole = new Map<string, Map<string, StatementClaim>>();
  const partial = new Set<string>();
  for (const link of dataset.claim_statements) {
    const version = versions.get(link.statement_version_id);
    const claim = evaluated.get(link.claim_id);
    if (!version || !claim || kindOf.get(claim.id) !== 'result' || misstated.has(version.id)) {
      continue;
    }
    if (link.effect === 'partial' && claim.state === 'live') partial.add(version.statement_id);
    if (!RESULTS.includes(link.effect)) continue;
    const ofStatement = whole.get(version.statement_id) ?? new Map<string, StatementClaim>();
    const earlier_wording =
      version.kind === 'formal' &&
      versionNumber(version) < (newestFormal.get(version.statement_id) ?? 0);
    // One claim can be attached to several wordings. The current one counts.
    if (ofStatement.get(claim.id)?.earlier_wording !== false) {
      const result = link.effect as ClaimResult;
      ofStatement.set(claim.id, { ...claim, result, earlier_wording });
    }
    whole.set(version.statement_id, ofStatement);
  }
  return {
    whole: new Map([...whole].map(([statement, claims]) => [statement, [...claims.values()]])),
    partial,
  };
}

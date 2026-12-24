import { DIMENSION_NAMES, type Dimension } from './dimensions.ts';
import { compareText } from './json.ts';
import type { Actor, Assertion, StatusVector, VectorCell, VectorEntry } from './records.ts';
import type { Dataset } from './tables.ts';

/** How strong the evidence for a claim is. See the table of levels in SPEC 3.3. */
export type ClaimLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface EvaluatedClaim {
  readonly id: string;
  readonly claimed_at: string | null;
  readonly state: 'live' | 'withdrawn' | 'refuted' | 'superseded';
  readonly level: ClaimLevel;
  /** Someone disputes it and nobody independent has settled the dispute. */
  readonly disputed: boolean;
  readonly machine_checked: boolean;
  readonly independently_checked: boolean;
  readonly human_reviewed: boolean;
  /** A check failed or a reviewer found an issue. */
  readonly problem_reported: boolean;
  /** Who accepted it, when it is at level 6. */
  readonly accepted_by: string | null;
  readonly vector: StatusVector;
}

/** Best value first. A reported problem comes before any pass, so it is never outvoted. */
const DISPLAY_ORDER: Partial<Record<Dimension, readonly string[]>> = {
  formalized: ['full_proof', 'partial_proof', 'statement_only'],
  machine_checked: ['failed', 'passed', 'partial'],
  replicated: ['failed', 'passed', 'partial'],
  reproduced: ['failed', 'partial', 'passed'],
  agent_reviewed: ['issue_found', 'no_issue_found', 'inconclusive'],
  human_reviewed: ['issue_found', 'no_issue_found', 'inconclusive'],
  community_accepted: ['contested', 'accepted'],
};

/** The dimensions that record somebody examining the claim. */
export const CHECKS = [
  'machine_checked',
  'replicated',
  'reproduced',
  'agent_reviewed',
  'human_reviewed',
] as const satisfies readonly Dimension[];

/** When the source gives no date, the day we saw it is the best we know. */
function when(row: { asserted_at: string | null; observed_at: string }): string {
  return row.asserted_at ?? row.observed_at;
}

function byAge(a: VectorEntry, b: VectorEntry): number {
  return (
    compareText(when(a), when(b)) ||
    compareText(a.observed_at, b.observed_at) ||
    compareText(a.assertion_id, b.assertion_id)
  );
}

/** Each actor's newest value, oldest first. */
function currentEntries(
  assertions: readonly Assertion[],
  parties: Parties,
  sharedAuthors: ReadonlySet<string>,
): VectorEntry[] {
  const entries = assertions
    .map(
      (row): VectorEntry => ({
        assertion_id: row.id,
        value: row.value,
        actor_id: row.actor_id,
        by_claimant: parties.includes(row.actor_id) || sharedAuthors.has(row.evidence_id ?? ''),
        method: row.method,
        method_detail: row.method_detail,
        source_url: row.source_url,
        asserted_at: row.asserted_at,
        observed_at: row.observed_at,
      }),
    )
    .sort(byAge);
  return [...new Map(entries.map((entry) => [entry.actor_id, entry])).values()].sort(byAge);
}

/**
 * The people and organizations behind a claim. An AI system or tool counts with
 * whoever runs it, so a lab cannot confirm its own claim through its own system.
 */
class Parties {
  readonly #ids: Set<string>;
  readonly #actors: ReadonlyMap<string, Actor>;

  constructor(actorIds: readonly string[], actors: ReadonlyMap<string, Actor>) {
    this.#actors = actors;
    this.#ids = new Set(actorIds.flatMap((id) => [id, actors.get(id)?.operator_id ?? id]));
  }

  includes(actorId: string): boolean {
    const operator = this.#actors.get(actorId)?.operator_id;
    return this.#ids.has(actorId) || (operator != null && this.#ids.has(operator));
  }
}

function combinedValue(dimension: Dimension, entries: readonly VectorEntry[]): string | null {
  const order = DISPLAY_ORDER[dimension];
  if (order === undefined) return entries.at(-1)?.value ?? null;
  return order.find((value) => entries.some((entry) => entry.value === value)) ?? null;
}

/**
 * Whether a dispute stands. The claimants' own rebuttal is shown, but it does
 * not settle a dispute that somebody else raised.
 */
function refutation(entries: readonly VectorEntry[]): string | null {
  return (
    entries.filter((entry) => !(entry.by_claimant && entry.value === 'rebutted')).at(-1)?.value ??
    null
  );
}

function groupBy<R>(rows: readonly R[], key: (row: R) => string | null): Map<string, R[]> {
  const groups = new Map<string, R[]>();
  for (const row of rows) {
    const name = key(row);
    if (name === null) continue;
    const group = groups.get(name);
    if (group) group.push(row);
    else groups.set(name, [row]);
  }
  return groups;
}

/** Works out the state, level and status vector of every claim. */
export function evaluateClaims(dataset: Dataset): Map<string, EvaluatedClaim> {
  const actors = new Map(dataset.actors.map((actor) => [actor.id, actor]));
  const actorsOf = groupBy(dataset.claim_actors, (row) => row.claim_id);
  const assertionsOf = groupBy(dataset.assertions, (row) => row.claim_id);
  const withPublicEvidence = new Set(
    dataset.evidence.filter((row) => row.stance === 'supports').map((row) => row.claim_id),
  );
  // A repeat by some of the original authors is on record, and not an outside check.
  const sharedAuthors = new Set(
    dataset.evidence.filter((row) => row.details_json.shares_authors === true).map((row) => row.id),
  );
  const replaced = new Set(dataset.claims.map((claim) => claim.supersedes_id));

  const evaluate = (id: string, claimed_at: string | null): EvaluatedClaim => {
    const parties = new Parties(
      (actorsOf.get(id) ?? []).map((row) => row.actor_id),
      actors,
    );
    const byDimension = groupBy(assertionsOf.get(id) ?? [], (row) => row.dimension);
    const entriesOf = (dimension: Dimension) =>
      currentEntries(byDimension.get(dimension) ?? [], parties, sharedAuthors);

    const cell = (dimension: Dimension): VectorCell | null => {
      const entries = entriesOf(dimension);
      const value = combinedValue(dimension, entries);
      return value === null ? null : { value, entries };
    };
    const vector = Object.fromEntries(
      DIMENSION_NAMES.map((dimension) => [dimension, cell(dimension)]),
    ) as StatusVector;

    /** Who gave the combined value, leaving out anyone who cannot be counted for it. */
    const backers = (dimension: Dimension, value: string, allowDerived: boolean) =>
      vector[dimension]?.value !== value
        ? []
        : entriesOf(dimension).filter(
            (entry) =>
              entry.value === value &&
              entry.method !== 'extracted_by_model' &&
              (allowDerived || entry.method !== 'derived'),
          );
    const isIndependent = (entry: VectorEntry) => !entry.by_claimant;

    const checks = backers('machine_checked', 'passed', true);
    const independently_checked =
      checks.some(isIndependent) || backers('replicated', 'passed', true).some(isIndependent);
    const human_reviewed = backers('human_reviewed', 'no_issue_found', false).some(
      (entry) => isIndependent(entry) && actors.get(entry.actor_id)?.kind === 'person',
    );
    const accepted = backers('community_accepted', 'accepted', false).find(isIndependent);
    const isPublic = withPublicEvidence.has(id);

    let level: ClaimLevel = 1;
    if (isPublic) level = 2;
    if (checks.length > 0) level = 3;
    if (independently_checked) level = 4;
    if (level >= 2 && human_reviewed) level = 5;
    if (accepted) level = 6;

    const refuted = refutation(entriesOf('refuted'));
    let state: EvaluatedClaim['state'] = 'live';
    if (vector.superseded !== null || replaced.has(id)) state = 'superseded';
    if (vector.claimed?.value === 'withdrawn') state = 'withdrawn';
    if (refuted === 'refuted') state = 'refuted';

    return {
      id,
      claimed_at,
      state,
      level,
      disputed: refuted === 'disputed',
      machine_checked: checks.length > 0,
      independently_checked,
      human_reviewed,
      problem_reported: CHECKS.some((dimension) => {
        const value = vector[dimension]?.value;
        return value === 'failed' || value === 'issue_found';
      }),
      accepted_by: accepted ? (actors.get(accepted.actor_id)?.name ?? accepted.actor_id) : null,
      vector,
    };
  };

  return new Map(dataset.claims.map((claim) => [claim.id, evaluate(claim.id, claim.claimed_at)]));
}

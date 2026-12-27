import { shortHash } from './hash.ts';
import { byStrength } from './headline.ts';
import { compareText } from './json.ts';
import { currentPositions, speakerOf, verdictOf } from './positions.ts';
import type { Discrepancy, Position } from './records.ts';
import { claimsOnStatements } from './statement-claims.ts';
import type { Dataset } from './tables.ts';
import { problemTiers } from './vocabulary-check.ts';

/** Raise this when a rule changes. It is stored with every disagreement. */
export const DISCREPANCY_RULE_VERSION = 4;

type DiscrepancyType = Discrepancy['type'];

interface Found {
  readonly statement_id: string;
  readonly type: DiscrepancyType;
  readonly left_position: string | null;
  readonly right_ref: string;
  /** What stays the same while the disagreement lasts. Position IDs do not. */
  readonly parties: readonly string[];
}

/** Independently checked. See the table of claim levels in SPEC 3.3. */
const CHECKED_LEVEL = 4;

/** The rule that matches by a problem's number, which says nothing about the exact wording. */
const NUMBER_RULE = 'A4';

/** What stands against "confirmed" in a list of findings. */
const DOUBTS = ['refuted', 'retracted', 'not_replicated', 'unlikely', 'disputed', 'mixed'];

/**
 * Whether one says yes and the other no. "Proved" and "disproved" depend on how
 * the question was put, so they are compared only when both sources are known to
 * use the same wording.
 */
function oppositeAnswers(a: Position, b: Position): boolean {
  if (a.match_rule === NUMBER_RULE || b.match_rule === NUMBER_RULE) return false;
  const values = new Set([a.value, b.value]);
  if (values.has('proved')) return values.has('disproved');
  if (values.has('assessed_high')) return values.has('assessed_low');
  if (values.has('confirmed')) return DOUBTS.some((word) => values.has(word));
  return values.has('reported') && (values.has('refuted') || values.has('disputed'));
}

/** The type of disagreement between two positions, or null when they agree well enough. */
function comparePositions(a: Position, b: Position): DiscrepancyType | null {
  const verdicts = new Set([verdictOf(a.value), verdictOf(b.value)]);
  const settled = verdicts.has('settled');
  const conflict = (settled && verdicts.has('open')) || oppositeAnswers(a, b);
  if (speakerOf(a) === speakerOf(b)) return conflict ? 'internal_conflict' : null;
  if (conflict) return 'position_conflict';
  return settled && verdicts.has('claimed') ? 'review_pending' : null;
}

/** The source that is behind goes first, so a reader meets "open" before "settled". */
function openFirst(a: Position, b: Position): [Position, Position] {
  const rank = (position: Position) => (verdictOf(position.value) === 'settled' ? 1 : 0);
  const order = rank(a) - rank(b) || compareText(speakerOf(a), speakerOf(b));
  return order < 0 || (order === 0 && compareText(a.id, b.id) <= 0) ? [a, b] : [b, a];
}

function groupByStatement(positions: readonly Position[]): Map<string, Position[]> {
  const groups = new Map<string, Position[]>();
  for (const position of positions) {
    const group = groups.get(position.statement_id);
    if (group) group.push(position);
    else groups.set(position.statement_id, [position]);
  }
  return groups;
}

function* betweenPositions(positions: readonly Position[]): Generator<Found> {
  const originals = positions.filter((position) => position.derived_from_position === null);
  for (const [index, first] of originals.entries()) {
    for (const second of originals.slice(index + 1)) {
      const type = comparePositions(first, second);
      if (type === null) continue;
      const [left, right] = openFirst(first, second);
      yield {
        statement_id: left.statement_id,
        type,
        left_position: left.id,
        right_ref: right.id,
        parties: [speakerOf(left), speakerOf(right)],
      };
    }
  }
}

/** A copy is compared only with what it copied. It is never a second opinion. */
function* staleCopies(
  positions: readonly Position[],
  sourceOf: ReadonlyMap<string, string>,
): Generator<Found> {
  for (const copy of positions) {
    if (copy.derived_from_position === null) continue;
    const upstreamSource = sourceOf.get(copy.derived_from_position);
    const upstream = positions.find(
      (each) => each.source_id === upstreamSource && each.derived_from_position === null,
    );
    if (!upstream) continue;
    const isSettled = (position: Position) => verdictOf(position.value) === 'settled';
    if (isSettled(copy) === isSettled(upstream)) continue;
    yield {
      statement_id: copy.statement_id,
      type: 'stale_copy',
      left_position: copy.id,
      right_ref: upstream.id,
      parties: [copy.source_id, upstream.source_id],
    };
  }
}

function* aboutClaims(
  statementId: string,
  positions: readonly Position[],
  dataset: Dataset,
  claims: ReturnType<typeof claimsOnStatements>['whole'],
): Generator<Found> {
  const kindOf = new Map(dataset.sources.map((source) => [source.id, source.kind]));
  const live = (claims.get(statementId) ?? []).filter((claim) => claim.state === 'live');
  for (const claim of live) {
    if (claim.disputed) {
      yield {
        statement_id: statementId,
        type: 'claim_disputed',
        left_position: null,
        right_ref: claim.id,
        parties: [claim.id],
      };
    }
  }

  // Several checked proofs of one statement are one reason to look again, not many.
  const [strongest] = live.filter((claim) => claim.level >= CHECKED_LEVEL).sort(byStrength);
  if (!strongest) return;
  for (const position of positions) {
    if (position.derived_from_position !== null) continue;
    const verdict = verdictOf(position.value);
    const waiting = verdict === 'open' || verdict === 'claimed';
    let type: DiscrepancyType | null = waiting ? 'evidence_ahead' : null;
    if (kindOf.get(position.source_id) === 'prize_body') {
      type = waiting || position.value === 'prize_undecided' ? 'prize_lag' : null;
    }
    if (type === null) continue;
    yield {
      statement_id: statementId,
      type,
      left_position: position.id,
      right_ref: strongest.id,
      parties: [position.source_id],
    };
  }
}

/**
 * Every disagreement in the record, by the rules of SPEC 3.7. The dataset's own
 * `discrepancies` are taken as the last run's: they supply the date each one was
 * first seen, and the ones that are over are closed and kept.
 */
export function deriveDiscrepancies(dataset: Dataset, now: string): Discrepancy[] {
  const { whole } = claimsOnStatements(dataset);
  const tiers = problemTiers(dataset);
  const byStatement = groupByStatement(currentPositions(dataset));
  const sourceOf = new Map(dataset.positions.map((position) => [position.id, position.source_id]));
  const previous = new Map(dataset.discrepancies.map((row) => [row.id, row]));
  const result = new Map<string, Discrepancy>();

  for (const { id: statementId, problem_id, lifecycle } of dataset.statements) {
    if (lifecycle !== 'active') continue;
    const positions = byStatement.get(statementId) ?? [];
    const found = [
      ...staleCopies(positions, sourceOf),
      ...betweenPositions(positions),
      // These compare a list with a proof. A repeat of a study is not one.
      ...(tiers.get(problem_id) === 'formal'
        ? aboutClaims(statementId, positions, dataset, whole)
        : []),
    ];
    for (const { type, parties, left_position, right_ref } of found) {
      const id = `d_${shortHash(JSON.stringify([statementId, type, ...parties]))}`;
      // Two records of one source can disagree with a third in the same way.
      if (result.has(id)) continue;
      const known = previous.get(id);
      result.set(id, {
        id,
        statement_id: statementId,
        type,
        left_position,
        right_ref,
        first_seen: known && known.closed_at === null ? known.first_seen : now,
        closed_at: null,
        rule_version: DISCREPANCY_RULE_VERSION,
      });
    }
  }
  const claims = new Set(dataset.claims.map((claim) => claim.id));
  const exists = (reference: string | null) =>
    reference === null || sourceOf.has(reference) || claims.has(reference);
  for (const row of previous.values()) {
    // It rested on a match that was taken back, so it never was a disagreement.
    if (!exists(row.left_position) || !exists(row.right_ref)) continue;
    if (!result.has(row.id)) result.set(row.id, { ...row, closed_at: row.closed_at ?? now });
  }
  return [...result.values()];
}

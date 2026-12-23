import { shortHash } from './hash.ts';

/** Entities numbered in order from a ledger. Numbers are never reused. */
export const NUMBERED_ENTITIES = {
  problem: 'P',
  statement: 'S',
  claim: 'C',
  evidence: 'E',
  review: 'R',
} as const;
export type NumberedEntity = keyof typeof NUMBERED_ENTITIES;

export const ID_PATTERNS = {
  problem: /^P[1-9]\d*$/,
  statement: /^S[1-9]\d*$/,
  claim: /^C[1-9]\d*$/,
  evidence: /^E[1-9]\d*$/,
  review: /^R[1-9]\d*$/,
  statementVersion: /^S[1-9]\d*\.v[1-9]\d*$/,
  explanation: /^P[1-9]\d*\.[a-z]{2}\.v[1-9]\d*$/,
  assertion: /^a_[0-9a-f]{16}$/,
  position: /^o_[0-9a-f]{16}$/,
  /** Lower-case words joined by hyphens: sources, actors. Safe in URLs and file names. */
  slug: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  sourceRecord: /^[a-z0-9]+(?:-[a-z0-9]+)*:\S.*$/,
  sourceRecordVersion: /^[a-z0-9]+(?:-[a-z0-9]+)*:\S.*@[0-9a-f]{16}$/,
} as const;

export function formatId(entity: NumberedEntity, number: number): string {
  if (!Number.isSafeInteger(number) || number < 1) {
    throw new RangeError(`An ID number must be a positive integer, got ${number}`);
  }
  return `${NUMBERED_ENTITIES[entity]}${number}`;
}

/** The number in an ID such as `P7`, or null when it is not an ID of that entity. */
export function parseId(entity: NumberedEntity, id: string): number | null {
  return ID_PATTERNS[entity].test(id) ? Number(id.slice(1)) : null;
}

export function sourceRecordId(sourceId: string, nativeId: string): string {
  return `${sourceId}:${nativeId}`;
}

export function sourceRecordVersionId(recordId: string, contentHash: string): string {
  if (!/^[0-9a-f]{64}$/.test(contentHash)) {
    throw new TypeError('A content hash must be 64 lower-case hex digits');
  }
  return `${recordId}@${contentHash.slice(0, 16)}`;
}

/** Hashing a JSON array keeps field boundaries, so ("ab", "c") and ("a", "bc") differ. */
function identityHash(parts: readonly (string | number | null)[]): string {
  return shortHash(JSON.stringify(parts));
}

export interface AssertionIdentity {
  claim_id: string | null;
  statement_version_id: string | null;
  dimension: string;
  value: string;
  actor_id: string;
  source_url: string;
  asserted_at: string | null;
}

/** `observed_at` is left out, so seeing the same fact twice gives the same ID. */
export function assertionId(a: AssertionIdentity): string {
  return `a_${identityHash([
    a.claim_id,
    a.statement_version_id,
    a.dimension,
    a.value,
    a.actor_id,
    a.source_url,
    a.asserted_at,
  ])}`;
}

export interface PositionIdentity {
  statement_id: string;
  source_id: string;
  value: string;
  asserted_at: string | null;
  derived_version: string | null;
  /** How many times the source has returned to this value after leaving it. */
  returns: number;
}

export function positionId(p: PositionIdentity): string {
  return `o_${identityHash([
    p.statement_id,
    p.source_id,
    p.value,
    p.asserted_at,
    p.derived_version,
    p.returns,
  ])}`;
}

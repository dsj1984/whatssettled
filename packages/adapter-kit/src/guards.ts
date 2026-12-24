import type { Guards } from './types.ts';

export interface RunSize {
  /** Records read in this run. */
  readonly records: number;
  /** Records we already had and that had not gone. */
  readonly known: number;
  /** Known records whose status differs from last time. */
  readonly statusChanged: number;
  /** Known records that were not in this run. */
  readonly missing: number;
}

/** In a small source one change is a large share, so a few are always allowed. */
const ALWAYS_ALLOWED = 10;

function exceeds(count: number, total: number, percent: number): boolean {
  return count > ALWAYS_ALLOWED && count > (total * percent) / 100;
}

/** Reasons to hold the run. Empty means it may publish. */
export function checkGuards(guards: Guards, size: RunSize): string[] {
  const reasons: string[] = [];
  if (size.records < guards.minRecords) {
    reasons.push(`${size.records} records, and at least ${guards.minRecords} were expected`);
  }
  if (exceeds(size.statusChanged, size.known, guards.maxChangePct)) {
    reasons.push(
      `${size.statusChanged} of ${size.known} statuses changed, over the limit of ${guards.maxChangePct}%`,
    );
  }
  if (exceeds(size.missing, size.known, guards.maxGonePct)) {
    reasons.push(
      `${size.missing} of ${size.known} records are missing, over the limit of ${guards.maxGonePct}%`,
    );
  }
  return reasons;
}

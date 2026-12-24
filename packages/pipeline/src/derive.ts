import {
  type Dataset,
  deriveChanges,
  deriveDiscrepancies,
  deriveStatuses,
} from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';

export interface DeriveReport {
  /** Open disagreements by type. */
  readonly disagreements: Readonly<Record<string, number>>;
  /** Statements with at least one. */
  readonly statements: number;
  readonly newChanges: number;
}

/**
 * Computes what follows from the record: disagreements, then headlines, which
 * mention them, then what is new since the last run.
 */
export async function derive(store: RecordStore, now = new Date()): Promise<DeriveReport> {
  const at = now.toISOString();
  const before: Dataset = await store.readAll();
  const discrepancies = deriveDiscrepancies(before, at);
  const statement_status = deriveStatuses({ ...before, discrepancies });
  const changes = deriveChanges(before, statement_status, at);
  await store.write('discrepancies', discrepancies);
  await store.write('statement_status', statement_status);
  await store.write('changes', changes);

  const open = discrepancies.filter((row) => row.closed_at === null);
  const disagreements: Record<string, number> = {};
  for (const { type } of open) disagreements[type] = (disagreements[type] ?? 0) + 1;
  return {
    disagreements,
    statements: new Set(open.map((row) => row.statement_id)).size,
    newChanges: changes.length - before.changes.length,
  };
}

import type { Adapter } from '@whatssettled/adapter-kit';
import { compareText, type Row } from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';
import { SourceHistory } from './history.ts';
import { readItems } from './read.ts';
import { type SnapshotStore, unpackItems } from './snapshot.ts';

export interface ReplayReport {
  readonly sourceId: string;
  readonly snapshots: number;
  /** Versions rebuilt from the saved responses. */
  readonly rebuilt: number;
  /** Rebuilt version IDs that are not on record. */
  readonly added: readonly string[];
  /** Version IDs recorded from these responses that the current parser no longer produces. */
  readonly removed: readonly string[];
}

export interface ReplayOptions {
  readonly store: RecordStore;
  readonly snapshots: SnapshotStore;
  /** Where the rebuilt records go. The real ones are never touched. */
  readonly scratch: RecordStore;
  /** Leave out snapshots taken before this day. */
  readonly from?: string;
}

/** Rebuilds records from saved responses with today's parsers. SPEC 3.4. */
export async function replay(
  adapters: readonly Adapter[],
  options: ReplayOptions,
): Promise<ReplayReport[]> {
  const taken = (await options.store.read('snapshots'))
    .filter((row) => options.from === undefined || row.fetched_at >= options.from)
    .sort((a, b) => compareText(a.fetched_at, b.fetched_at));
  const onRecord = await options.store.read('source_record_versions');
  const records: Row<'source_records'>[] = [];
  const versions: Row<'source_record_versions'>[] = [];
  const reports: ReplayReport[] = [];

  for (const adapter of adapters) {
    const sourceId = adapter.manifest.id;
    const own = taken.filter((row) => row.source_id === sourceId);
    const history = new SourceHistory(sourceId);
    for (const row of own) {
      const items = unpackItems(await options.snapshots.get(row.r2_key), row.sha256);
      const read = readItems(adapter, items);
      const seen = { runId: row.run_id, at: row.fetched_at, snapshotSha256: row.sha256 };
      history.apply(history.compare(read.records), [], seen);
    }
    const rebuilt = history.rows;
    records.push(...rebuilt.records);
    versions.push(...rebuilt.versions);

    const replayed = new Set(own.map((row) => row.sha256));
    // The oldest saved response also rebuilds records first seen before it, in a
    // run whose response was not kept. Those are on record too, so all count here.
    const recorded = new Set(onRecord.map((row) => row.id));
    const before = new Set(
      onRecord
        .filter((row) => row.snapshot_sha256 !== null && replayed.has(row.snapshot_sha256))
        .map((row) => row.id),
    );
    const after = new Set(rebuilt.versions.map((row) => row.id));
    reports.push({
      sourceId,
      snapshots: own.length,
      rebuilt: after.size,
      added: [...after].filter((id) => !recorded.has(id)),
      removed: [...before].filter((id) => !after.has(id)),
    });
  }
  await options.scratch.write('source_records', records);
  await options.scratch.write('source_record_versions', versions);
  return reports;
}

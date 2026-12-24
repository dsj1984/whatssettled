import { type Adapter, emitFacts, type Facts, type StoredRecord } from '@whatssettled/adapter-kit';
import { compareText, type Dataset, type Row, type Tier } from '@whatssettled/core';
import { toStoredRecord } from '../history.ts';
import { withComparedScores } from './scores.ts';

/** A source record as it stands, with what its adapter reads from it. */
export interface Entry {
  readonly id: string;
  readonly sourceId: string;
  readonly version: Row<'source_record_versions'>;
  readonly record: StoredRecord;
  readonly facts: Facts;
  readonly gone: boolean;
  /** Listed by hand for this site, so what it refers to was checked by a person. */
  readonly curated: boolean;
  /** One paper of a source that lists tested papers. Its ID is the paper's. */
  readonly isPaper: boolean;
  /** The kinds of evidence its source is about. */
  readonly tiers: readonly Tier[];
}

/**
 * Reads the newest version of one record, or null when its source has no adapter.
 * All entries together take a lot of memory, so read them one by one where you can.
 */
export function entryReader(
  data: Pick<Dataset, 'source_records' | 'source_record_versions'>,
  adapters: readonly Adapter[],
): (row: Row<'source_records'>) => Entry | null {
  const adapterOf = new Map(adapters.map((adapter) => [adapter.manifest.id, adapter]));
  const newest = new Map<string, Row<'source_record_versions'>>();
  for (const version of data.source_record_versions) {
    const known = newest.get(version.source_record_id);
    if (!known || compareText(known.observed_at, version.observed_at) < 0) {
      newest.set(version.source_record_id, version);
    }
  }
  return (row) => {
    const adapter = adapterOf.get(row.source_id);
    const version = newest.get(row.id);
    if (!adapter || !version) return null;
    const record = toStoredRecord(row, version);
    let facts: Facts;
    try {
      facts = emitFacts(adapter, record);
    } catch (cause) {
      // A record that left its source keeps the shape an older parser gave it.
      if (row.gone_at !== null) return null;
      throw new Error(`${row.id} can not be read by the current adapter`, { cause });
    }
    if (facts.statements.length > 1 || facts.positions.length > 1) {
      throw new Error(`${row.id} is about more than one statement. Give each its own record.`);
    }
    const gone = row.gone_at !== null;
    const curated = ['curated', 'prize_body'].includes(adapter.manifest.role);
    const { pages, tiers } = adapter.manifest;
    const isPaper = pages === 'papers';
    return {
      id: row.id,
      sourceId: row.source_id,
      version,
      record,
      facts,
      gone,
      curated,
      isPaper,
      tiers,
    };
  };
}

/**
 * False for a source that must not show, such as one that asked us to stop. Its records stay,
 * and the pages of findings that rest on it go with the next run.
 */
export function isPublished({ manifest }: Adapter): boolean {
  return manifest.state === 'live' || manifest.state === 'degraded';
}

/**
 * The newest version of every record of the sources that have an adapter. Scores of AI
 * models are compared here, because what one entry says depends on another.
 */
export function readEntries(
  data: Pick<Dataset, 'source_records' | 'source_record_versions'>,
  adapters: readonly Adapter[],
): Entry[] {
  const read = entryReader(data, adapters);
  return withComparedScores(data.source_records.flatMap((row) => read(row) ?? []));
}

export function sameRef(entry: Entry, scheme: string): string | null {
  return (
    entry.facts.refs.find((ref) => ref.scheme === scheme && ref.relation === 'same')?.value ?? null
  );
}

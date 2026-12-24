import type { StoredRecord } from '@whatssettled/adapter-kit';
import {
  canonicalJson,
  compareText,
  type JsonObject,
  type Row,
  sha256Hex,
  sourceRecordId,
  sourceRecordVersionId,
} from '@whatssettled/core';

type RecordRow = Row<'source_records'>;
type VersionRow = Row<'source_record_versions'>;

/** Where the locator sits inside `fields_json`. It is saved but not compared. */
const LOCATOR = '_locator';

/** Everything that makes a version different from the one before it. A new address does not. */
function contentOf(record: StoredRecord): string {
  const { title, fields, derived_from, derived_version } = record;
  return canonicalJson({ title, fields, derived_from, derived_version });
}

export function toStoredRecord(row: RecordRow, version: VersionRow): StoredRecord {
  const { [LOCATOR]: locator, ...fields } = version.fields_json;
  return {
    native_id: row.native_id,
    url: row.url,
    title: version.title,
    fields,
    locator: (locator ?? {}) as JsonObject,
    derived_from: version.derived_from,
    derived_version: version.derived_version,
  };
}

interface Entry {
  row: RecordRow;
  /** Oldest first. */
  readonly versions: VersionRow[];
}

export interface Observation {
  readonly runId: string;
  readonly at: string;
  readonly snapshotSha256: string | null;
}

export interface Changes {
  readonly added: readonly StoredRecord[];
  readonly changed: readonly { readonly before: StoredRecord; readonly after: StoredRecord }[];
  /** Same content at a new address. */
  readonly moved: readonly StoredRecord[];
  /** Marked as gone earlier, and back. */
  readonly returned: readonly string[];
  /** Known, not marked as gone, and not in this sweep. */
  readonly missing: readonly string[];
}

/** The records of one source and every version we have seen of them. */
export class SourceHistory {
  readonly sourceId: string;
  readonly #entries = new Map<string, Entry>();

  constructor(
    sourceId: string,
    records: Iterable<RecordRow> = [],
    versions: Iterable<VersionRow> = [],
  ) {
    this.sourceId = sourceId;
    const byRecord = new Map<string, Entry>();
    for (const row of records) {
      const entry = { row, versions: [] };
      this.#entries.set(row.native_id, entry);
      byRecord.set(row.id, entry);
    }
    const ordered = [...versions].sort((a, b) => compareText(a.observed_at, b.observed_at));
    for (const version of ordered) {
      const entry = byRecord.get(version.source_record_id);
      if (!entry) throw new Error(`${version.id} belongs to no known record`);
      entry.versions.push(version);
    }
  }

  get rows(): { records: RecordRow[]; versions: VersionRow[] } {
    const entries = [...this.#entries.values()];
    return {
      records: entries.map((entry) => entry.row),
      versions: entries.flatMap((entry) => entry.versions),
    };
  }

  /** Records that had not gone when last seen. */
  get known(): number {
    return [...this.#entries.values()].filter((entry) => entry.row.gone_at === null).length;
  }

  latest(nativeId: string): StoredRecord | null {
    const entry = this.#entries.get(nativeId);
    const version = entry?.versions.at(-1);
    return entry && version ? toStoredRecord(entry.row, version) : null;
  }

  compare(now: ReadonlyMap<string, StoredRecord>): Changes {
    const added: StoredRecord[] = [];
    const changed: { before: StoredRecord; after: StoredRecord }[] = [];
    const moved: StoredRecord[] = [];
    const returned: string[] = [];
    for (const [nativeId, after] of now) {
      const before = this.latest(nativeId);
      if (!before) added.push(after);
      else if (contentOf(before) !== contentOf(after)) changed.push({ before, after });
      else if (before.url !== after.url) moved.push(after);
      if (this.#entries.get(nativeId)?.row.gone_at) returned.push(nativeId);
    }
    const missing = [...this.#entries.values()]
      .filter(({ row }) => row.gone_at === null && !now.has(row.native_id))
      .map(({ row }) => row.native_id)
      .sort(compareText);
    return { added, changed, moved, returned, missing };
  }

  /** Applies what `compare` found. `gone` names the records now taken as removed. */
  apply(changes: Changes, gone: readonly string[], seen: Observation): void {
    for (const record of changes.added) {
      this.#entries.set(record.native_id, {
        row: {
          id: sourceRecordId(this.sourceId, record.native_id),
          source_id: this.sourceId,
          native_id: record.native_id,
          url: record.url,
          first_seen: seen.at,
          last_seen: seen.at,
          gone_at: null,
        },
        versions: [],
      });
      this.#addVersion(record, seen);
    }
    for (const { after } of changes.changed) {
      this.#update(after.native_id, { url: after.url, last_seen: seen.at });
      this.#addVersion(after, seen);
    }
    for (const record of changes.moved) this.#update(record.native_id, { url: record.url });
    for (const nativeId of changes.returned) {
      this.#update(nativeId, { gone_at: null, last_seen: seen.at });
    }
    for (const nativeId of gone) this.#update(nativeId, { gone_at: seen.at });
  }

  #entry(nativeId: string): Entry {
    const entry = this.#entries.get(nativeId);
    if (!entry) throw new Error(`${this.sourceId} has no record ${nativeId}`);
    return entry;
  }

  #update(nativeId: string, values: Partial<RecordRow>): void {
    const entry = this.#entry(nativeId);
    entry.row = { ...entry.row, ...values };
  }

  #addVersion(record: StoredRecord, seen: Observation): void {
    const { row, versions } = this.#entry(record.native_id);
    // A source can go back to an earlier wording. That is a new event with a
    // date of its own, so the count of earlier visits is part of the hash.
    const content = contentOf(record);
    const visits = versions.filter(
      (version) => contentOf(toStoredRecord(row, version)) === content,
    ).length;
    const contentHash = sha256Hex(visits === 0 ? content : `${content}#${visits}`);
    const hasLocator = Object.keys(record.locator).length > 0;
    versions.push({
      id: sourceRecordVersionId(row.id, contentHash),
      source_record_id: row.id,
      content_hash: contentHash,
      snapshot_sha256: seen.snapshotSha256,
      run_id: seen.runId,
      title: record.title,
      fields_json: hasLocator ? { ...record.fields, [LOCATOR]: record.locator } : record.fields,
      derived_from: record.derived_from,
      derived_version: record.derived_version,
      observed_at: seen.at,
    });
  }
}

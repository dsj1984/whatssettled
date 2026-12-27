import {
  type Adapter,
  checkGuards,
  compareShapes,
  createHttpClient,
  doiOfEvidence,
  emitFacts,
  type FetchContext,
  type RawItem,
  type SourceManifest,
  type StoredRecord,
} from '@whatssettled/adapter-kit';
import { compareText, type Row, type TableName, toFiles } from '@whatssettled/core';
import type { RecordStore } from '@whatssettled/core/record-store';
import { type Changes, SourceHistory } from './history.ts';
import { type ReadResult, readItems } from './read.ts';
import { readEntries } from './resolve/entries.ts';
import { packItems, type SnapshotStore, snapshotKey } from './snapshot.ts';
import { readState, type SourceState, writeState } from './state.ts';
import { ulid } from './ulid.ts';

const HOUR_MS = 3_600_000;

/**
 * Shorter than the period they stand for, because scheduled jobs start late and
 * a source must not skip a turn over it.
 */
const DUE_AFTER_MS: Record<SourceManifest['cadence'], number> = {
  'every-run': 0,
  daily: 20 * HOUR_MS,
  weekly: 6.5 * 24 * HOUR_MS,
  monthly: 27 * 24 * HOUR_MS,
};

/** More unreadable items than this means the format changed, not that one file is odd. */
const MAX_FAILED_SHARE = 0.01;

const HOLDS_BEFORE_DEGRADED = 2;
/** A slow source fails after this long, so that the others still get their turn. */
const SOURCE_BUDGET_MS = 30 * 60_000;
const MAX_ERROR_LENGTH = 2000;

export interface IngestOptions {
  readonly store: RecordStore;
  /** Where raw responses go. Null keeps none, which also rules out a replay. */
  readonly snapshots: SnapshotStore | null;
  readonly repoRoot: string;
  readonly now?: () => Date;
  /** Reads every source, due or not, changed or not. */
  readonly force?: boolean;
  /** Sources whose guards a person has looked at and overruled for this run. */
  readonly accept?: ReadonlySet<string>;
  /** Reads and compares, and writes nothing. */
  readonly dryRun?: boolean;
  /** For tests, which reach no site. */
  readonly context?: (adapter: Adapter) => Partial<FetchContext>;
  /** Every adapter, for lookups, when only some of them run. Default: those that run. */
  readonly adapters?: readonly Adapter[];
}

export interface SourceReport {
  readonly sourceId: string;
  readonly outcome: Row<'runs'>['outcome'] | 'not-due';
  readonly counts: Readonly<Record<string, number>>;
  /** Why the run failed or was held. */
  readonly problems: readonly string[];
  /** New fields upstream, and items that could not be read. Nothing stopped for them. */
  readonly notes: readonly string[];
  /** Status changes as `id: before -> after`, for the report. */
  readonly statusChanges: readonly string[];
  readonly degraded: boolean;
}

interface Tables {
  sources: Map<string, Row<'sources'>>;
  runs: Row<'runs'>[];
  snapshots: Row<'snapshots'>[];
  source_records: Row<'source_records'>[];
  source_record_versions: Row<'source_record_versions'>[];
}

export function sourceRow(manifest: SourceManifest, degraded: boolean): Row<'sources'> {
  return {
    id: manifest.id,
    name: manifest.name,
    home_url: manifest.homeUrl,
    license_spdx: manifest.license.spdx,
    license_note: manifest.license.note,
    attribution: manifest.attribution,
    kind: manifest.role,
    upstream_id: manifest.upstream,
    stale_after_h: manifest.staleAfterHours,
    adapter_kind: manifest.kind,
    mode: manifest.mode,
    cadence: manifest.cadence,
    state: degraded && manifest.state === 'live' ? 'degraded' : manifest.state,
  };
}

/** The status words a record gives us, as one comparable text. */
function statusOf(adapter: Adapter, record: StoredRecord): string {
  return emitFacts(adapter, record)
    .positions.map((position) => position.value)
    .join('+');
}

function findStatusChanges(adapter: Adapter, changes: Changes): string[] {
  return changes.changed.flatMap(({ before, after }) => {
    let was: string;
    try {
      was = statusOf(adapter, before);
    } catch {
      // Saved by an older parser whose fields this one no longer understands.
      return [];
    }
    const is = statusOf(adapter, after);
    return was === is ? [] : [`${after.native_id}: ${was} -> ${is}`];
  });
}

/**
 * A changed parser is due at once, or its fix would wait up to a month to take effect. A failed
 * source is too. A held one was read in full and waits for a person, so once a day is enough.
 */
function isDue(adapter: Adapter, runs: readonly Row<'runs'>[], now: Date): boolean {
  const own = runs
    .filter((run) => run.source_id === adapter.manifest.id)
    .sort((a, b) => compareText(a.started_at, b.started_at));
  const last = own.at(-1);
  const good = own.findLast((run) => run.outcome !== 'failed' && run.outcome !== 'held');
  const isOver = (run: Row<'runs'> | undefined, ms: number) =>
    run === undefined ||
    run.parser_version !== adapter.parserVersion ||
    now.getTime() - Date.parse(run.started_at) >= ms;
  const cadence = DUE_AFTER_MS[adapter.manifest.cadence];
  if (last?.outcome === 'held') return isOver(last, Math.min(cadence, DUE_AFTER_MS.daily));
  return isOver(good, cadence);
}

async function collect(items: AsyncIterable<RawItem>): Promise<RawItem[]> {
  const all: RawItem[] = [];
  for await (const item of items) all.push(item);
  return all;
}

interface Inspection {
  readonly problems: string[];
  readonly notes: string[];
}

function formatDrift(adapter: Adapter, read: ReadResult, state: SourceState) {
  // A new parser may describe the shape differently, so there is nothing to compare.
  const sameParser = state.parser_version === adapter.parserVersion;
  const drift = state.shape && sameParser ? compareShapes(state.shape, read.shape) : null;
  return {
    added: (drift?.added ?? []).map((each) => `New upstream: ${each}`),
    breaking: (drift?.breaking ?? []).map((each) => `The format changed: ${each}`),
  };
}

/** Compares a read with the last good one. Problems hold the run. */
function inspect(
  adapter: Adapter,
  read: ReadResult,
  state: SourceState,
  changes: Changes,
  known: number,
  statusChanged: number,
): Inspection {
  const drift = formatDrift(adapter, read, state);
  return {
    problems: [
      ...drift.breaking,
      ...checkGuards(adapter.guards, {
        records: read.records.size,
        known,
        statusChanged,
        missing: changes.missing.length,
      }),
    ],
    notes: [...drift.added, ...read.failures.map((each) => `Not read: ${each}`)],
  };
}

/**
 * What a `lookup` source is asked about: what our other entries say they are, and the
 * papers that they give as evidence.
 */
function knownRefs(
  tables: Tables,
  adapters: readonly Adapter[],
  scheme: string,
  withPapers: boolean,
): string[] {
  const sweeps = adapters.filter((each) => each.manifest.mode === 'sweep');
  const found = readEntries(tables, sweeps)
    .filter((entry) => !entry.gone)
    .flatMap(({ facts }) => [
      ...facts.refs
        .filter((ref) => ref.scheme === scheme && ref.relation === 'same')
        .map((ref) => ref.value),
      ...(withPapers && scheme === 'doi'
        ? facts.evidence.flatMap((item) => doiOfEvidence(item) ?? [])
        : []),
    ]);
  return [...new Set(found)].sort(compareText);
}

/** The pages that entries belong on and do not open, by the rest of their keys. */
function askedPages(tables: Tables, adapters: readonly Adapter[], scheme: string): string[] {
  const sweeps = adapters.filter((each) => each.manifest.mode === 'sweep');
  const prefix = `${scheme}:`;
  const keys = readEntries(tables, sweeps).flatMap(({ gone, facts: { page } }) =>
    !gone && page?.opens === false && page.key.startsWith(prefix)
      ? page.key.slice(prefix.length)
      : [],
  );
  return [...new Set(keys)].sort(compareText);
}

/** Lookups last, so that they also ask about what the others found in this run. */
function sweepsFirst(adapters: readonly Adapter[]): Adapter[] {
  const rank = ({ manifest }: Adapter) => (manifest.mode === 'lookup' ? 1 : 0);
  return adapters.toSorted((a, b) => rank(a) - rank(b));
}

async function ingestSource(
  adapter: Adapter,
  tables: Tables,
  options: IngestOptions,
): Promise<SourceReport> {
  const { manifest } = adapter;
  const { store } = options;
  const now = options.now ?? (() => new Date());
  const startedAt = now();
  const runId = ulid(startedAt);
  const context: FetchContext = {
    http: createHttpClient({
      minIntervalMs: manifest.minIntervalMs,
      timeoutMs: manifest.timeoutMs,
      budgetMs: SOURCE_BUDGET_MS,
    }),
    repoRoot: options.repoRoot,
    known: (scheme, withEvidence = false) =>
      knownRefs(tables, options.adapters ?? [], scheme, withEvidence),
    asked: (scheme) => askedPages(tables, options.adapters ?? [], scheme),
    ...options.context?.(adapter),
  };
  const state = await readState(store.root, manifest.id);
  let version: string | null = null;

  const finish = async (
    result: Omit<SourceReport, 'sourceId' | 'degraded'> & { outcome: Row<'runs'>['outcome'] },
    next: SourceState,
  ): Promise<SourceReport> => {
    const degraded = next.holds >= HOLDS_BEFORE_DEGRADED;
    tables.sources.set(manifest.id, sourceRow(manifest, degraded));
    tables.runs.push({
      id: runId,
      source_id: manifest.id,
      started_at: startedAt.toISOString(),
      finished_at: now().toISOString(),
      outcome: result.outcome,
      upstream_version: version,
      parser_version: adapter.parserVersion,
      counts_json: { ...result.counts },
      error: result.problems.join('\n').slice(0, MAX_ERROR_LENGTH) || null,
    });
    if (!options.dryRun) await writeState(store.root, manifest.id, next);
    return { sourceId: manifest.id, degraded, ...result };
  };
  const empty = { counts: {}, problems: [], notes: [], statusChanges: [] };

  try {
    version = await adapter.probe(context);
    const upToDate =
      version !== null &&
      version === state.upstream_version &&
      adapter.parserVersion === state.parser_version;
    if (upToDate && !options.force) return await finish({ outcome: 'unchanged', ...empty }, state);

    const items = await collect(adapter.fetch(context));
    // The source can move between the check and the read. What was read counts.
    version = items[0]?.context.commit ?? version;
    const read = readItems(adapter, items);
    if (read.unknownWords.length > 0) {
      const words = read.unknownWords.map((word) => JSON.stringify(word)).join(', ');
      return await finish(
        { outcome: 'held', ...empty, problems: [`Unknown status words: ${words}`] },
        { ...state, holds: state.holds + 1 },
      );
    }
    if (read.failures.length > items.length * MAX_FAILED_SHARE) {
      return await finish(
        {
          outcome: 'held',
          ...empty,
          problems: [
            `${read.failures.length} of ${items.length} items could not be read`,
            ...formatDrift(adapter, read, state).breaking,
            ...read.failures.slice(0, 5),
          ],
        },
        { ...state, holds: state.holds + 1 },
      );
    }

    const isOurs = (row: { source_id: string }) => row.source_id === manifest.id;
    const prefix = `${manifest.id}:`;
    const history = new SourceHistory(
      manifest.id,
      tables.source_records.filter(isOurs),
      tables.source_record_versions.filter((row) => row.source_record_id.startsWith(prefix)),
    );
    const known = history.known;
    const changes = history.compare(read.records);
    const statusChanges = findStatusChanges(adapter, changes);
    // A record behind an unreadable item is not known to be missing.
    const complete = read.failures.length === 0;
    const missing = complete ? changes.missing : [];
    const absentBefore = new Set(state.missing);
    // A site can lose a record for a day. Files in this repository were removed on purpose.
    const isCopied = manifest.kind === 'file' && 'dir' in manifest.file;
    const gone = isCopied ? missing : missing.filter((nativeId) => absentBefore.has(nativeId));
    const counts = {
      items: items.length,
      records: read.records.size,
      added: changes.added.length,
      changed: changes.changed.length,
      status_changed: statusChanges.length,
      missing: missing.length,
      gone: gone.length,
      duplicates: read.duplicates,
      unreadable_items: read.failures.length,
    };
    const { problems, notes } = inspect(
      adapter,
      read,
      state,
      { ...changes, missing },
      known,
      statusChanges.length,
    );
    if (problems.length > 0 && !options.accept?.has(manifest.id)) {
      return await finish(
        { outcome: 'held', counts, problems, notes, statusChanges },
        { ...state, holds: state.holds + 1 },
      );
    }

    const writes =
      changes.added.length +
        changes.changed.length +
        changes.moved.length +
        changes.returned.length +
        gone.length >
      0;
    if (writes) {
      const at = startedAt.toISOString();
      const bundle = options.snapshots && !options.dryRun ? packItems(items) : null;
      history.apply(changes, gone, { runId, at, snapshotSha256: bundle?.sha256 ?? null });
      const { records, versions } = history.rows;
      // All sources are written together at the end. A row that cannot be written has to fail
      // here, where it stops only its own source.
      toFiles('source_records', records);
      toFiles('source_record_versions', versions);
      if (options.snapshots && bundle) {
        if (!tables.snapshots.some((row) => row.sha256 === bundle.sha256)) {
          const key = snapshotKey(manifest.id, runId, startedAt);
          await options.snapshots.put(key, bundle.compressed);
          tables.snapshots.push({
            sha256: bundle.sha256,
            run_id: runId,
            source_id: manifest.id,
            r2_key: key,
            url: manifest.homeUrl,
            bytes: bundle.bytes,
            fetched_at: at,
          });
        }
      }
      tables.source_records = [...tables.source_records.filter((row) => !isOurs(row)), ...records];
      tables.source_record_versions = [
        ...tables.source_record_versions.filter((row) => !row.source_record_id.startsWith(prefix)),
        ...versions,
      ];
    }
    return await finish(
      {
        outcome: complete ? (writes ? 'ok' : 'unchanged') : 'partial',
        counts,
        problems: [],
        notes,
        statusChanges,
      },
      {
        // An incomplete read is repeated next time even if the source has not moved.
        // So is one with records missing for the first time, to confirm they are gone.
        upstream_version: complete && missing.length === gone.length ? version : null,
        parser_version: adapter.parserVersion,
        shape: read.shape,
        missing: complete ? missing.filter((nativeId) => !gone.includes(nativeId)) : state.missing,
        holds: 0,
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return finish({ outcome: 'failed', ...empty, problems: [message] }, state);
  }
}

/** Runs every adapter that is due. One source failing never stops another. */
export async function ingest(
  adapters: readonly Adapter[],
  options: IngestOptions,
): Promise<SourceReport[]> {
  const { store } = options;
  const now = options.now ?? (() => new Date());
  const tables: Tables = {
    sources: new Map((await store.read('sources')).map((row) => [row.id, row])),
    runs: await store.read('runs'),
    snapshots: await store.read('snapshots'),
    source_records: await store.read('source_records'),
    source_record_versions: await store.read('source_record_versions'),
  };

  const reports: SourceReport[] = [];
  for (const adapter of sweepsFirst(adapters)) {
    const { id, state } = adapter.manifest;
    if (state === 'retired' || state === 'hidden') {
      tables.sources.set(id, sourceRow(adapter.manifest, false));
    } else if (options.force || options.accept?.has(id) || isDue(adapter, tables.runs, now())) {
      reports.push(await ingestSource(adapter, tables, { adapters, ...options }));
    } else {
      // The manifest can change between two checks.
      const { holds } = await readState(store.root, id);
      tables.sources.set(id, sourceRow(adapter.manifest, holds >= HOLDS_BEFORE_DEGRADED));
      reports.push({
        sourceId: id,
        outcome: 'not-due',
        counts: {},
        problems: [],
        notes: [],
        statusChanges: [],
        degraded: false,
      });
    }
  }

  if (!options.dryRun) {
    const write = async <T extends TableName>(table: T, rows: Iterable<Row<T>>) => {
      await store.write(table, rows);
    };
    await write(
      'sources',
      [...tables.sources.values()].sort((a, b) => compareText(a.id, b.id)),
    );
    await write('snapshots', tables.snapshots);
    await write('source_records', tables.source_records);
    await write('source_record_versions', tables.source_record_versions);
    // Last, so an interrupted run is not on record as finished.
    await write('runs', tables.runs);
  }
  return reports;
}

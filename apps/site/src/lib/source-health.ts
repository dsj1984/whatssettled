import type { Dataset, Run, Source } from '@whatssettled/core';
import type { SiteIndex } from './dataset.ts';

const HOUR_MS = 3_600_000;
/** A partial read left out a few items and saved the rest. */
const GOOD: readonly Run['outcome'][] = ['ok', 'unchanged', 'partial'];

/**
 * `failed`: the last check got no answer. `held`: it got one that looked wrong, so the
 * earlier data stays. `late`: no good check for longer than this source's own limit.
 */
export type Health = 'good' | 'failed' | 'held' | 'late' | 'unread' | 'retired';

export const HEALTH_TEXT: Record<Health, string> = {
  good: 'Up to date',
  failed: 'No answer last time',
  held: 'New data on hold',
  late: 'Behind schedule',
  unread: 'Not read yet',
  retired: 'No longer read',
};

/** What readers should know when a source is not up to date. */
export const HEALTH_NOTE: Partial<Record<Health, string>> = {
  failed: 'It did not answer our last check. What we have stays, and we ask again in the next run.',
  held: 'Its last answer looked wrong, so we kept the earlier data. We ask again in the next run.',
  late: 'Our last good check is longer ago than we allow for this source.',
  unread: 'We have not been able to read it yet.',
};

const stillRead = (health: Health) => health !== 'retired';

/** One line for all sources that we still read. The browser uses it too. */
export function summaryOf(all: readonly Health[]): string {
  const read = all.filter(stillRead);
  const good = read.filter((health) => health === 'good').length;
  if (good === read.length) return `All ${good} sources are up to date`;
  return `${good} of ${read.length} sources are up to date`;
}

export const CADENCE_TEXT: Record<NonNullable<Source['cadence']>, string> = {
  'every-run': 'four times a day',
  daily: 'every day',
  weekly: 'every week',
  monthly: 'every month',
};

export interface SourceStatus {
  readonly source: Source;
  readonly health: Health;
  readonly lastGood: string | null;
  /** From then on, the source is late unless a new check has gone well. */
  readonly lateAt: string | null;
  /** The last check that brought something new. */
  readonly lastNew: string | null;
  readonly records: number;
  /** Records behind something that a page says. */
  readonly used: number;
}

const endOf = (run: Run | undefined) => (run ? (run.finished_at ?? run.started_at) : null);

/** `runs` has the newest first. */
export function healthOf(source: Source, runs: readonly Run[], now: string) {
  const lastGood = endOf(runs.find((run) => GOOD.includes(run.outcome)));
  const lateAt =
    lastGood && new Date(Date.parse(lastGood) + source.stale_after_h * HOUR_MS).toISOString();
  const last = runs[0]?.outcome;
  let health: Health = 'good';
  if (source.state === 'retired') health = 'retired';
  else if (!lateAt) health = last === 'failed' || last === 'held' ? last : 'unread';
  else if (lateAt < new Date(now).toISOString()) health = 'late';
  else if (last === 'failed' || last === 'held') health = last;
  return { health, lastGood, lateAt: health === 'retired' ? null : lateAt };
}

function countBySource(ids: Iterable<string>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const id of ids) {
    const source = id.slice(0, id.indexOf(':'));
    counts.set(source, (counts.get(source) ?? 0) + 1);
  }
  return counts;
}

function usedRecords(data: Dataset): Set<string> {
  const versions = [...data.positions, ...data.assertions, ...data.statement_versions];
  return new Set(
    versions.flatMap(({ source_record_version_id: id }) => (id ? [id.split('@')[0] ?? id] : [])),
  );
}

/** Every source that readers may know about, by name. */
export function sourceStatuses(index: SiteIndex): SourceStatus[] {
  const { data } = index;
  const current = new Set(data.source_records.flatMap((row) => (row.gone_at ? [] : [row.id])));
  const records = countBySource(current);
  const used = countBySource([...usedRecords(data)].filter((id) => current.has(id)));
  return data.sources
    .filter(({ state }) => !['candidate', 'shadow', 'hidden'].includes(state))
    .toSorted((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))
    .map((source) => {
      const runs = index.runsBySource.get(source.id) ?? [];
      return {
        source,
        ...healthOf(source, runs, index.asOf),
        lastNew: endOf(runs.find((run) => run.outcome === 'ok')),
        records: records.get(source.id) ?? 0,
        used: used.get(source.id) ?? 0,
      };
    });
}

/** How many sources we read: the number that the Sources page opens with. */
export function sourcesRead(index: SiteIndex): number {
  return sourceStatuses(index).filter(({ health }) => stillRead(health)).length;
}

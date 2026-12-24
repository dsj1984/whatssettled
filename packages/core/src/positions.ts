import { compareText } from './json.ts';
import type { Position } from './records.ts';
import type { Dataset } from './tables.ts';

/** What a position comes down to when two are compared. Null for words about a prize. */
export type Verdict = 'open' | 'claimed' | 'settled';

/**
 * `reported`, `mixed` and `disputed` are missing on purpose: a list that says so has
 * not fallen behind another one.
 */
const VERDICTS: Readonly<Record<string, Verdict>> = {
  open: 'open',
  stated_open: 'open',
  claimed: 'claimed',
  proved: 'settled',
  disproved: 'settled',
  solved_unspecified: 'settled',
  independent: 'settled',
  candidate: 'open',
  confirmed: 'settled',
  refuted: 'settled',
  retracted: 'settled',
  discarded: 'settled',
};

export function verdictOf(value: string): Verdict | null {
  return VERDICTS[value] ?? null;
}

/** Who a position speaks for: the source, or the one whose verdict it passes on. */
export function speakerOf(position: Pick<Position, 'source_id' | 'said_by'>): string {
  return position.said_by ?? position.source_id;
}

/**
 * What each source says today: the newest position of each source record. Older
 * ones are history, and an entry that left its source no longer says anything.
 * One source can hold two records of the same statement, and both count.
 */
export function currentPositions(
  dataset: Pick<Dataset, 'sources' | 'source_records' | 'source_record_versions' | 'positions'>,
): Position[] {
  const published = new Set(
    dataset.sources
      .filter((source) => source.state === 'live' || source.state === 'degraded')
      .map((source) => source.id),
  );
  const gone = new Set(
    dataset.source_records.filter((row) => row.gone_at !== null).map((row) => row.id),
  );
  const wanted = new Set(dataset.positions.map((position) => position.source_record_version_id));
  const recordOf = new Map(
    dataset.source_record_versions
      .filter((version) => wanted.has(version.id))
      .map((version) => [version.id, version.source_record_id]),
  );
  const newest = new Map<string, Position>();
  for (const position of dataset.positions) {
    if (!published.has(position.source_id)) continue;
    const record = recordOf.get(position.source_record_version_id ?? '');
    if (record !== undefined && gone.has(record)) continue;
    // The record decides, not the statement: an entry can move to another statement.
    const key = record ?? `${position.source_id} ${position.statement_id} ${position.source_url}`;
    const known = newest.get(key);
    if (known === undefined || compareText(known.observed_at, position.observed_at) <= 0) {
      newest.set(key, position);
    }
  }
  return [...newest.values()];
}

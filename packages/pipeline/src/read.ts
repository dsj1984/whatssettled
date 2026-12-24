import {
  type Adapter,
  emitFacts,
  type RawItem,
  readItem,
  type Shape,
  type StoredRecord,
  shapeOfValues,
  UnknownStatusWordError,
} from '@whatssettled/adapter-kit';

export interface ReadResult {
  readonly records: ReadonlyMap<string, StoredRecord>;
  readonly shape: Shape;
  /** Items that could not be read, with the reason. Their records are unknown, not gone. */
  readonly failures: readonly string[];
  readonly unknownWords: readonly string[];
  readonly duplicates: number;
}

/** Runs the pure half of an adapter over everything that was fetched. */
export function readItems(adapter: Adapter, items: readonly RawItem[]): ReadResult {
  const records = new Map<string, StoredRecord>();
  const shapes: unknown[] = [];
  const failures: string[] = [];
  const unknownWords = new Set<string>();
  let duplicates = 0;

  for (const item of items) {
    try {
      for (const value of adapter.shapeOf(item)) shapes.push(value);
      for (const record of readItem(adapter, item)) {
        // A paged list can move between requests and show an entry twice.
        if (records.has(record.native_id)) duplicates += 1;
        emitOrCollect(adapter, record, unknownWords);
        records.set(record.native_id, record);
      }
    } catch (error) {
      failures.push(`${item.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return {
    records,
    shape: shapeOfValues(shapes),
    failures,
    unknownWords: [...unknownWords],
    duplicates,
  };
}

/** Facts are rebuilt from the saved record later. Here they are only checked. */
function emitOrCollect(adapter: Adapter, record: StoredRecord, unknownWords: Set<string>): void {
  try {
    emitFacts(adapter, record);
  } catch (error) {
    if (!(error instanceof UnknownStatusWordError)) throw error;
    unknownWords.add(error.word);
  }
}

import { sha256Hex } from './hash.ts';
import { canonicalJson, compareText } from './json.ts';
import { type Row, rowKey, TABLES, type TableName } from './tables.ts';

/**
 * One record as a line. Columns keep the schema's order, so `id` comes first,
 * and anything nested is sorted. Equal records always give equal text.
 */
export function serializeRow<T extends TableName>(table: T, row: Row<T>): string {
  const parsed = TABLES[table].schema.parse(row) as Record<string, unknown>;
  const columns = Object.keys(TABLES[table].schema.shape).map(
    (column) => `${JSON.stringify(column)}:${canonicalJson(parsed[column])}`,
  );
  return `{${columns.join(',')}}`;
}

/** `where` names the file in errors. */
export function parseNdjson<T extends TableName>(
  table: T,
  content: string,
  where: string,
): Row<T>[] {
  const rows: Row<T>[] = [];
  for (const [index, line] of content.split('\n').entries()) {
    if (line === '') continue;
    try {
      rows.push(TABLES[table].schema.parse(JSON.parse(line)) as Row<T>);
    } catch (cause) {
      throw new Error(`${where}:${index + 1} is not a valid ${table} row`, { cause });
    }
  }
  return rows;
}

function sourceOf(row: Record<string, unknown>): string {
  if (typeof row.source_id === 'string') return row.source_id;
  const recordId = String(row.source_record_id);
  return recordId.slice(0, recordId.indexOf(':'));
}

function fileName<T extends TableName>(table: T, row: Row<T>, key: string): string {
  switch (TABLES[table].partition) {
    case 'single':
      return 'all.ndjson';
    case 'source':
      return `${sourceOf(row)}.ndjson`;
    case 'hash':
      return `${sha256Hex(key).charAt(0)}.ndjson`;
    case 'source-hash':
      return `${sourceOf(row)}-${sha256Hex(key).charAt(0)}.ndjson`;
  }
}

/** A table as sorted files, keyed by file name. Two rows with one key is an error. */
export function toFiles<T extends TableName>(
  table: T,
  rows: Iterable<Row<T>>,
): Map<string, string> {
  const files = new Map<string, Map<string, string>>();
  for (const row of rows) {
    const line = serializeRow(table, row);
    const key = rowKey(table, row);
    const name = fileName(table, row, key);
    const lines = files.get(name) ?? new Map<string, string>();
    if (lines.has(key)) throw new Error(`${table} has two rows with the key ${key}`);
    files.set(name, lines.set(key, line));
  }
  return new Map(
    [...files]
      .sort(([a], [b]) => compareText(a, b))
      .map(([name, lines]) => [
        name,
        [...lines]
          .sort(([a], [b]) => compareText(a, b))
          .map(([, line]) => `${line}\n`)
          .join(''),
      ]),
  );
}

import type { ListMeta } from './stored.ts';

// Long lists are cut into files of rows. Each value of each filter has one bit
// for every row, so the Worker can filter without reading the rows. The build
// and the Worker share this file.

export const ROWS_PER_FILE = 500;
/** Files of rows read for one answer. With a rare filter, the page is then shorter than asked. */
export const MAX_ROW_FILES = 6;

export const rowsFile = (list: string, file: number) => `${list}/${file}.json`;
export const bitsFile = (list: string, filter: string, value: number) =>
  `${list}/${filter}/${value}.bin`;

export function toBits(rows: number, has: (row: number) => boolean): Uint8Array {
  const bits = new Uint8Array(Math.ceil(rows / 8));
  for (let row = 0; row < rows; row += 1) {
    if (has(row)) bits[row >> 3] = (bits[row >> 3] ?? 0) | (1 << (row & 7));
  }
  return bits;
}

const hasBit = (bits: Uint8Array, row: number) => ((bits[row >> 3] ?? 0) & (1 << (row & 7))) !== 0;

export interface Selection {
  /** Rows of the next answer, in order. */
  rows: number[];
  /** Rows that match in the whole list. */
  total: number;
  /** Where the answer after this one starts. Null at the end. */
  next: number | null;
}

/** The rows from `start` on that every filter has. */
export function select(
  { total: length }: ListMeta,
  filters: readonly Uint8Array[],
  start: number,
  limit: number,
): Selection {
  const rows: number[] = [];
  const files = new Set<number>();
  let total = 0;
  let next: number | null = null;
  for (let row = 0; row < length; row += 1) {
    if (!filters.every((bits) => hasBit(bits, row))) continue;
    total += 1;
    if (row < start || next !== null) continue;
    const file = Math.floor(row / ROWS_PER_FILE);
    if (rows.length === limit || (files.size === MAX_ROW_FILES && !files.has(file))) {
      next = row;
    } else {
      rows.push(row);
      files.add(file);
    }
  }
  return { rows, total, next };
}

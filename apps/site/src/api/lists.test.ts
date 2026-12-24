import { expect, it } from 'vitest';
import { MAX_ROW_FILES, ROWS_PER_FILE, select, toBits } from './lists.ts';

const total = 40_000;
const even = toBits(total, (row) => row % 2 === 0);
const rare = toBits(total, (row) => row % 1000 === 0);
const meta = { total, filters: {} };

function walk(filters: Uint8Array[], limit: number) {
  const pages: number[][] = [];
  let start: number | null = 0;
  while (start !== null) {
    const { rows, next, total: matching } = select(meta, filters, start, limit);
    pages.push(rows);
    if (next === null) return { rows: pages.flat(), pages, total: matching };
    start = next;
  }
  throw new Error('unreachable');
}

it('returns every matching row once, in order', () => {
  const found = walk([even], 200);
  expect(found.total).toBe(20_000);
  expect(found.rows).toEqual(Array.from({ length: 20_000 }, (_, i) => i * 2));
});

it('needs a row to pass every filter', () => {
  const odd = toBits(total, (row) => row % 2 === 1);
  expect(select(meta, [even, rare], 0, 5).total).toBe(40);
  expect(select(meta, [even, odd], 0, 5)).toEqual({ rows: [], total: 0, next: null });
});

it('reads few files even when the matches are far apart', () => {
  const { pages, rows } = walk([rare], 200);
  expect(rows).toHaveLength(40);
  for (const page of pages) {
    const files = new Set(page.map((row) => Math.floor(row / ROWS_PER_FILE)));
    expect(page.length).toBeGreaterThan(0);
    expect(files.size).toBeLessThanOrEqual(MAX_ROW_FILES);
  }
});

import { mkdir, readFile, rename, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createClient } from '@libsql/client';
import { type Dataset, TABLE_NAMES, vocabularyProblems } from '@whatssettled/core';
import { getTableColumns, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/libsql';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';
import { tables } from './schema.ts';

/** SQLite allows 32,766 values in one statement. */
const MAX_VALUES = 30_000;
const MAX_ROWS = 500;

function* chunks<R>(rows: readonly R[], size: number): Generator<R[]> {
  for (let start = 0; start < rows.length; start += size) yield rows.slice(start, start + size);
}

/**
 * Builds the SQLite file from the records. The file is disposable: it is always
 * built from nothing, and it replaces the old one only when everything is valid.
 */
export async function buildDatabase(dataset: Dataset, path: string): Promise<void> {
  const problems = vocabularyProblems(dataset);
  if (problems.length > 0) throw new Error(`The records are not valid:\n${problems.join('\n')}`);

  const partial = `${path}.partial`;
  await mkdir(dirname(path), { recursive: true });
  await rm(partial, { force: true });
  const client = createClient({ url: `file:${partial}` });
  try {
    await client.executeMultiple(await readFile(new URL('../schema.sql', import.meta.url), 'utf8'));
    // Rows can refer to later rows, such as a problem to its successor. With the
    // checks on, SQLite would then search whole tables for each row it adds. One
    // check of every reference comes at the end. This has no effect in a transaction.
    await client.execute('PRAGMA foreign_keys = OFF');
    await drizzle(client).transaction(async (tx) => {
      for (const name of TABLE_NAMES) {
        const table: SQLiteTable = tables[name];
        const columns = Object.keys(getTableColumns(table)).length;
        const size = Math.min(MAX_ROWS, Math.floor(MAX_VALUES / columns));
        for (const rows of chunks<Record<string, unknown>>(dataset[name], size)) {
          await tx.insert(table).values(rows);
        }
      }
      const broken = await tx.all<{ table: string; rowid: number; parent: string }>(
        sql`PRAGMA foreign_key_check`,
      );
      if (broken.length > 0) {
        const shown = broken
          .slice(0, 10)
          .map((row) => `${row.table} row ${row.rowid} refers to a missing row in ${row.parent}`);
        throw new Error(`${broken.length} broken references:\n${shown.join('\n')}`);
      }
    });
  } catch (error) {
    client.close();
    await rm(partial, { force: true });
    throw error;
  }
  client.close();
  await rename(partial, path);
}

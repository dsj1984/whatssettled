import { access } from 'node:fs/promises';
import { createClient } from '@libsql/client';
import { type Dataset, emptyDataset, TABLE_NAMES, TABLES } from '@whatssettled/core';
import { asc, getTableColumns } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/libsql';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';
import { tables } from './schema.ts';

/** Every table of a built database, each sorted by key. */
export async function loadDataset(path: string): Promise<Dataset> {
  // The client would otherwise create an empty file.
  await access(path);
  const client = createClient({ url: `file:${path}` });
  try {
    const db = drizzle(client);
    const dataset = emptyDataset();
    for (const name of TABLE_NAMES) {
      const table: SQLiteTable = tables[name];
      const columns = getTableColumns(table);
      const order = TABLES[name].key.flatMap((key) => {
        const column = columns[key];
        return column ? [asc(column)] : [];
      });
      const rows = await db
        .select()
        .from(table)
        .orderBy(...order);
      Object.assign(dataset, { [name]: rows });
    }
    return dataset;
  } finally {
    client.close();
  }
}

import type { Row, Store } from './store.ts';

// What a backup holds. Without sessions and jobs that somebody has out, since people sign in
// again and jobs are handed out again.

/** In the order of putting them back. People come last, and say that it is complete. */
export const COPIED = ['facts', 'jobs', 'agents', 'identities', 'answers', 'users'] as const;
export type CopiedTable = (typeof COPIED)[number];
/** Rows in one file. Explanations are long, and a file has to fit in memory several times. */
export const COPY_SIZE = 500;

export interface CopyPage {
  rows: Row[];
  /** Where the next page begins, or null after the last. */
  next: number | null;
}

export function copyPage(store: Store, table: CopiedTable, after: number): CopyPage {
  const found = store.all(
    `SELECT rowid AS at, * FROM ${table} WHERE rowid > ? ORDER BY rowid LIMIT ?`,
    after,
    COPY_SIZE,
  );
  const last = found.length === COPY_SIZE ? Number(found.at(-1)?.at) : null;
  return { rows: found.map(({ at: _, ...row }) => row), next: last };
}

export function putBack(store: Store, table: CopiedTable, rows: readonly Row[]): void {
  store.transaction(() => {
    if (store.all('SELECT id FROM users LIMIT 1').length > 0 && table !== 'users') {
      throw new Error('There are people here already, and a copy would mix with their work');
    }
    for (const row of rows) {
      const names = Object.keys(row);
      if (!names.every((name) => /^[a-z_]+$/.test(name))) throw new Error('Not a copy of ours');
      store.all(
        `INSERT OR REPLACE INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`,
        ...Object.values(row),
      );
    }
  });
}

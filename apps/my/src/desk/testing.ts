import { DatabaseSync } from 'node:sqlite';
import { Desk, type RemoteDesk } from './desk.ts';
import type { Row, Store } from './store.ts';

/** A desk in memory, for tests. */
export function memoryDesk(): Desk {
  const db = new DatabaseSync(':memory:');
  const store: Store = {
    all: (query, ...values) => db.prepare(query).all(...values) as Row[],
    transaction(run) {
      db.exec('BEGIN');
      try {
        const result = run();
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return new Desk(store);
}

/** Copies what goes in and out, as the way to another machine does. */
export function remote(desk: Desk): RemoteDesk {
  return new Proxy({} as RemoteDesk, {
    get:
      (_, name) =>
      async (...args: unknown[]) => {
        const method = desk[name as keyof Desk] as (...given: unknown[]) => unknown;
        return structuredClone(method.apply(desk, structuredClone(args)));
      },
  });
}

import { DatabaseSync } from 'node:sqlite';
import { Desk, type RemoteDesk } from './desk.ts';
import type { Row, Store } from './store.ts';

export function memoryStore(): Store {
  const db = new DatabaseSync(':memory:');
  return {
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
}

/** A desk in memory, for tests. It believes everybody and hands out no test jobs. */
export const memoryDesk = (options?: ConstructorParameters<typeof Desk>[1]): Desk =>
  new Desk(memoryStore(), { needed: 0, random: () => 1, ...options });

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

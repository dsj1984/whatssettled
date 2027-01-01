import { DurableObject } from 'cloudflare:workers';
import { Desk } from './desk/desk.ts';
import type { Row, Value } from './desk/store.ts';

interface SqlState {
  storage: {
    sql: { exec: (query: string, ...values: Value[]) => { toArray: () => Row[] } };
    transactionSync: <T>(run: () => T) => T;
  };
}

/** The desk in its one place, with its own SQLite file. Cloudflare can restore 30 days of it. */
export class DeskObject extends DurableObject {
  readonly #desk: Desk;

  constructor(state: SqlState, env: { TOP_PACE: string; CHECKS_OWN: string; VOUCHED: string }) {
    super(state, env);
    const { sql, transactionSync } = state.storage;
    this.#desk = new Desk(
      {
        all: (query, ...values) => sql.exec(query, ...values).toArray(),
        transaction: (run) => transactionSync.call(state.storage, run) as ReturnType<typeof run>,
      },
      {
        top: env.TOP_PACE.split(' '),
        checksOwn: env.CHECKS_OWN.split(' '),
        vouched: env.VOUCHED.split(' '),
      },
    );
  }

  /** One door for every method, so that there is no list of them to keep. */
  call(name: keyof Desk, args: unknown[]): unknown {
    if (
      !Object.getOwnPropertyNames(Desk.prototype).includes(name) ||
      name === ('constructor' as string)
    ) {
      throw new Error(`The desk has no ${name}`);
    }
    return (this.#desk[name] as (...given: unknown[]) => unknown).apply(this.#desk, args);
  }
}

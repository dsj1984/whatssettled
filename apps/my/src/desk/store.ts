export type Value = string | number | null;
export type Row = Record<string, Value>;

/** The little of SQLite that the desk needs, so that its tests run without Cloudflare. */
export interface Store {
  all(query: string, ...values: Value[]): Row[];
  /** Undoes everything inside when it throws. */
  transaction<T>(run: () => T): T;
}

/** Each step runs once, in order. Never change one that is live: add another. */
const STEPS: readonly (readonly string[])[] = [
  [
    'CREATE TABLE facts (name TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT',
    `CREATE TABLE users (
      id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, paused INTEGER NOT NULL DEFAULT 0,
      kinds TEXT NOT NULL, fields TEXT NOT NULL DEFAULT '[]', weekly_limit INTEGER NOT NULL
    ) STRICT`,
    // The number that GitHub or Google gives an account. No name and no email address.
    `CREATE TABLE identities (
      provider TEXT NOT NULL, account TEXT NOT NULL, user_id TEXT NOT NULL,
      PRIMARY KEY (provider, account)
    ) STRICT`,
    'CREATE INDEX identities_user ON identities (user_id)',
    `CREATE TABLE sessions (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL
    ) STRICT`,
    `CREATE TABLE jobs (
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, fields TEXT NOT NULL,
      rank INTEGER NOT NULL, payload TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'open',
      about TEXT, result TEXT, answers INTEGER NOT NULL DEFAULT 0, decided_at INTEGER
    ) STRICT`,
    'CREATE INDEX jobs_open ON jobs (state, kind, rank)',
    `CREATE TABLE leases (
      job_id TEXT NOT NULL, user_id TEXT NOT NULL, about TEXT, company TEXT NOT NULL,
      agent_id TEXT, text TEXT, expires_at INTEGER NOT NULL,
      PRIMARY KEY (job_id, user_id)
    ) STRICT`,
    'CREATE INDEX leases_user ON leases (user_id)',
    `CREATE TABLE answers (
      id TEXT PRIMARY KEY, job_id TEXT NOT NULL, user_id TEXT NOT NULL, company TEXT NOT NULL,
      model TEXT, agent_id TEXT, about TEXT, answer TEXT NOT NULL, quote TEXT NOT NULL,
      outcome TEXT NOT NULL, sent_at INTEGER NOT NULL
    ) STRICT`,
    'CREATE INDEX answers_job ON answers (job_id)',
    'CREATE INDEX answers_user ON answers (user_id, sent_at)',
  ],
  [
    `CREATE TABLE agents (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, company TEXT NOT NULL,
      created_at INTEGER NOT NULL, last_used INTEGER
    ) STRICT`,
    'CREATE INDEX agents_user ON agents (user_id)',
  ],
  [
    // The answer to a job in the state `known`, which only tests how careful an agent is.
    'ALTER TABLE jobs ADD COLUMN known TEXT',
    // How somebody did on such a job: `right`, `wrong` or `none`. Null for every real job.
    'ALTER TABLE answers ADD COLUMN test TEXT',
  ],
  // It was 20 for everybody who never chose, and stopped an agent that should go on by itself.
  ['UPDATE users SET weekly_limit = 2000 WHERE weekly_limit = 20'],
  ['UPDATE users SET weekly_limit = 10000 WHERE weekly_limit = 2000'],
  ['UPDATE users SET weekly_limit = 100000 WHERE weekly_limit = 10000'],
  // Whoever allowed every kind of job allows the new one too.
  [
    `UPDATE users SET kinds = json_insert(kinds, '$[#]', 'explain')
     WHERE json_array_length(kinds) = 3`,
    'CREATE INDEX answers_about ON answers (about)',
  ],
  // Most of these failed over their one-line question, whose rule was too strict. One more try each.
  [
    `UPDATE jobs SET state = 'open', about = NULL, decided_at = NULL
     WHERE kind = 'explain' AND state = 'disputed'`,
  ],
  // Without the person in it, SQLite read all answers of a person again for each open job, and
  // the desk stood still for up to 17 seconds whenever an agent asked for work.
  ['CREATE INDEX answers_job_user ON answers (job_id, user_id)', 'DROP INDEX answers_job'],
  // Several agents at work on one connection, each with a job of its own.
  ['ALTER TABLE leases ADD COLUMN helper TEXT'],
  // The site's build says which jobs help most. Until its next list all are alike.
  ['ALTER TABLE jobs ADD COLUMN priority INTEGER NOT NULL DEFAULT 3'],
  // Whoever allowed every kind of job allows the new one too.
  [
    `UPDATE users SET kinds = json_insert(kinds, '$[#]', 'source')
     WHERE json_array_length(kinds) = 4`,
  ],
  [
    `UPDATE users SET kinds = json_insert(kinds, '$[#]', 'passage')
     WHERE json_array_length(kinds) = 5`,
  ],
];

export function migrate(store: Store): void {
  store.all('CREATE TABLE IF NOT EXISTS steps (step INTEGER PRIMARY KEY) STRICT');
  const done = Number(store.all('SELECT count(*) AS n FROM steps')[0]?.n);
  for (const [index, step] of STEPS.entries()) {
    if (index < done) continue;
    store.transaction(() => {
      for (const query of step) store.all(query);
      store.all('INSERT INTO steps (step) VALUES (?)', index);
    });
  }
}

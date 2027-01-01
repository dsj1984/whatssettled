import { expect, it } from 'vitest';
import { type Bucket, backUp, restore } from './backup.ts';
import { COPIED } from './desk/copies.ts';
import { memoryDesk, remote } from './desk/testing.ts';
import { SAMPLE_JOBS } from './testing.ts';

const DAY = 86_400_000;
const NOW = Date.UTC(2027, 0, 1, 5);

function memoryBucket() {
  const files = new Map<string, string>();
  const bucket: Bucket = {
    put: async (key, value) => void files.set(key, value),
    get: async (key) => {
      const text = files.get(key);
      return text === undefined ? null : { text: async () => text };
    },
    list: async () => ({ objects: [...files.keys()].map((key) => ({ key })), truncated: false }),
    delete: async (keys) => {
      for (const key of keys) files.delete(key);
    },
  };
  return { files, bucket };
}

function usedDesk() {
  const desk = memoryDesk();
  const jobs = Array.from({ length: 2300 }, (_, n) => ({ ...SAMPLE_JOBS[1], id: `year-${n}` }));
  desk.sync(jobs as typeof SAMPLE_JOBS, NOW);
  const { user } = desk.signIn({
    provider: 'github',
    account: '1',
    current: null,
    token_hash: 'secret-hash',
    expires_at: NOW + DAY,
    now: NOW,
  });
  const agent = desk.addAgent(user, 'Claude', 'anthropic', NOW);
  desk.take({ user, company: 'anthropic', kinds: ['year'], count: 2, agent, now: NOW });
  const [task] = desk.held(user, agent, NOW);
  desk.answer({
    user,
    job: task?.job.id as string,
    model: null,
    answer: { result: 'no_single_year', reason: 'x' },
    quote: 'none',
    now: NOW,
  });
  return { desk, user };
}

it('puts everything back into an empty desk', async () => {
  const { desk, user } = usedDesk();
  const { files, bucket } = memoryBucket();
  expect(await backUp(remote(desk), bucket, NOW)).toBe(true);
  expect(await backUp(remote(desk), bucket, NOW + 1000)).toBe(false);
  expect(desk.health().backup_at).toBe(NOW);
  expect([...files.values()].join()).not.toContain('secret-hash');

  const empty = memoryDesk();
  const done = await restore(remote(empty), bucket, '2027-01-01');
  expect(done).toMatchObject({ jobs: { rows: 2300, files: 5 }, users: { rows: 1 } });
  for (const table of COPIED.filter((each) => each !== 'facts')) {
    expect(empty.copyPage(table, 0), table).toEqual(desk.copyPage(table, 0));
  }
  expect(empty.history(user, 1)).toEqual(desk.history(user, 1));
  // Never over the work of people who are there.
  await expect(restore(remote(empty), bucket, '2027-01-01')).rejects.toThrow('already');
});

it('refuses a copy with a part missing, and can be tried again', async () => {
  const { desk } = usedDesk();
  const { files, bucket } = memoryBucket();
  await backUp(remote(desk), bucket, NOW);
  const part = files.get('2027-01-01/jobs-1.json') as string;
  files.delete('2027-01-01/jobs-1.json');
  const empty = remote(memoryDesk());
  await expect(restore(empty, bucket, '2027-01-01')).rejects.toThrow('jobs-1');
  files.set('2027-01-01/jobs-1.json', '[]');
  await expect(restore(empty, bucket, '2027-01-01')).rejects.toThrow('1800 of 2300');
  files.set('2027-01-01/jobs-1.json', part);
  await restore(empty, bucket, '2027-01-01');
});

it('throws copies away before they are 30 days old', async () => {
  const { desk } = usedDesk();
  const { files, bucket } = memoryBucket();
  for (const day of [0, 1, 28, 29]) await backUp(remote(desk), bucket, NOW + day * DAY);
  const days = new Set([...files.keys()].map((key) => key.slice(0, 10)));
  expect([...days]).toEqual(['2027-01-02', '2027-01-29', '2027-01-30']);
});

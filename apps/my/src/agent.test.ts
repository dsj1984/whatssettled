import type { Job } from '@whatssettled/core/jobs';
import { describe, expect, it } from 'vitest';
import { memoryDesk, remote } from './desk/testing.ts';
import { callTool } from './testing.ts';

const NOW = Date.UTC(2026, 11, 30);
const yearJob = (n: number): Job => ({
  id: `year-P${n}`,
  kind: 'year',
  problem: `P${n}`,
  title: 'A question',
  question: null,
  fields: ['mathematics'],
});

function connect(
  jobs: number,
  { more = [] as Job[], ...options }: { more?: Job[]; top?: string[]; random?: () => number } = {},
) {
  let now = NOW;
  const desk = memoryDesk(options);
  desk.sync([...Array.from({ length: jobs }, (_, n) => yearJob(n + 1)), ...more], NOW);
  const { user } = desk.signIn({
    provider: 'github',
    account: '1',
    current: null,
    token_hash: 'hash',
    expires_at: NOW + 1,
    now: NOW,
  });
  const agent = desk.addAgent(user, 'Codex', 'openai', NOW);
  const setup = {
    desk: remote(desk),
    fetch,
    now: () => now,
    statements: 'https://unused.example',
    origin: 'https://my.example.com',
    isOverLimit: async () => false,
  };
  const call = (name: 'next_jobs' | 'send_answers', args: object) =>
    callTool(setup, { user, agent }, name, args);
  const jobOf = async (args: object) => /year-P\d+/.exec(await call('next_jobs', args))?.[0];
  const pass = (ms: number) => {
    now += ms;
  };
  return { desk, user, call, jobOf, pass };
}
const answerTo = (job: string | undefined) => ({
  answers: [{ job, result: 'no_single_year', reason: 'Many steps.' }],
});
const answer = (n: number) => answerTo(`year-P${n}`);

it('lets several agents of one connection answer a batch, and says what is left of it', async () => {
  const { desk, user, call } = connect(3);

  expect(await call('next_jobs', { count: 2 })).toContain('year-P2');
  const first = await call('send_answers', answer(1));
  expect(first).toContain('Not answered yet: year-P2');
  // An app that sends an answer twice hears that it is there, and nothing is kept twice.
  const again = await call('send_answers', answer(1));
  expect(again).toContain('year-P1: already kept.');
  expect(again).toContain('Not answered yet: year-P2');
  const last = await call('send_answers', answer(2));
  expect(last).toContain('next_jobs hands out the next one');
  expect(last).toContain('last 24 hours: 2 (Find a year 2)');
  expect(last).toContain('https://my.example.com/contributions');
  expect(await call('next_jobs', { count: 2 })).toContain('year-P3');
  expect(desk.exportAnswers(user, 1)).toHaveLength(2);
});

describe('helpers of one connection', () => {
  it('get a job each, and the same one again until it is answered', async () => {
    const { desk, user, call, jobOf } = connect(30);
    const names = Array.from({ length: 10 }, (_, n) => `${n + 1}`);
    const jobs = await Promise.all(names.map((helper) => jobOf({ helper, count: 5 })));
    expect(new Set(jobs).size).toBe(10);
    // One that forgot what it was doing gets its job back, also when it sends a number.
    expect(await jobOf({ helper: 3 })).toBe(jobs[2]);

    const sent = await call('send_answers', answerTo(jobs[2]));
    expect(sent).toContain('kept');
    expect(sent).toContain('next_jobs hands out the next one');
    expect(jobs).not.toContain(await jobOf({ helper: '3' }));
    expect(desk.exportAnswers(user, 1)).toHaveLength(1);
  });

  it('cannot pile up jobs, and one that ended frees its job after half an hour', async () => {
    const { call, jobOf, pass } = connect(30);
    for (let n = 0; n < 10; n++) await jobOf({ helper: `a${n}` });
    const more = await call('next_jobs', { helper: 'b' });
    expect(more).toContain('the most at once');
    expect(more).not.toContain('STOP');
    pass(31 * 60_000);
    expect(await jobOf({ helper: 'b' })).toBe('year-P1');
  });

  it('leave an agent without a name its own jobs, which hears how to share the work', async () => {
    const { call, jobOf } = connect(30);
    const first = await call('next_jobs', { count: 2 });
    expect(first).not.toContain('different helper name');
    expect(await jobOf({ helper: '1' })).toBe('year-P3');
    const again = await call('next_jobs', {});
    expect(again).toContain('different helper name');
    expect(again).toContain('year-P2');
    expect(again).not.toContain('year-P3');
    expect(await call('send_answers', answer(1))).toContain('Not answered yet: year-P2. ');
  });

  it('need a name that fits', async () => {
    const { call } = connect(1);
    expect(await call('next_jobs', { helper: 'x'.repeat(41) })).toContain('at most 40');
    expect(await call('next_jobs', { helper: {} })).toContain('a name or a number');
  });
});

describe('asking for certain kinds', () => {
  const news: Job = { ...yearJob(9), id: 'news-P9', kind: 'news', since: '2026-12-01' } as Job;

  it('works for the accounts of the owner, and a wrong kind is named', async () => {
    const { call } = connect(3, { top: ['github:1'], more: [news] });
    expect(await call('next_jobs', { kinds: ['news'] })).toContain('news-P9');
    expect(await call('next_jobs', { kinds: '["news"]' })).toContain('news-P9');
    expect(await call('next_jobs', { kinds: ['easy'], helper: 'a' })).toContain('one or more of');
    expect(await call('next_jobs', { kinds: [], helper: 'a' })).toContain('one or more of');
    expect(await call('next_jobs', { kinds: ['news'], helper: 'a' })).toContain('STOP');
  });

  it('still mixes in hidden tests of other kinds', async () => {
    const { desk, jobOf } = connect(0, { top: ['github:1'], more: [news], random: () => 0 });
    desk.setSamples([{ job: yearJob(7), known: { year: 1900 } }], NOW);
    expect(await jobOf({ kinds: ['news'] })).toBe('year-P7');
  });

  it('changes nothing for other people', async () => {
    const { call } = connect(3, { more: [news] });
    // News goes first in the usual order.
    expect(await call('next_jobs', { kinds: ['year'] })).toContain('news-P9');
  });
});

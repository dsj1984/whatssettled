import type { Job } from '@whatssettled/core/jobs';
import { expect, it } from 'vitest';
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

it('lets several agents of one connection answer a batch, and says what is left of it', async () => {
  const desk = memoryDesk();
  desk.sync([1, 2, 3].map(yearJob), NOW);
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
    now: () => NOW,
    statements: 'https://unused.example',
    origin: 'https://my.example.com',
    isOverLimit: async () => false,
  };
  const call = (name: 'next_jobs' | 'send_answers', args: object) =>
    callTool(setup, { user, agent }, name, args);
  const answer = (n: number) => ({
    answers: [{ job: `year-P${n}`, result: 'no_single_year', reason: 'Many steps.' }],
  });

  expect(await call('next_jobs', { count: 2 })).toContain('year-P2');
  const first = await call('send_answers', answer(1));
  expect(first).toContain('Not answered yet: year-P2');
  // An app that sends an answer twice hears that it is there, and nothing is kept twice.
  const again = await call('send_answers', answer(1));
  expect(again).toContain('year-P1: already kept.');
  expect(again).toContain('Not answered yet: year-P2');
  const last = await call('send_answers', answer(2));
  expect(last).toContain('next_jobs hands out the next one');
  expect(await call('next_jobs', { count: 2 })).toContain('year-P3');
  expect(desk.exportAnswers(user, 1)).toHaveLength(2);
});

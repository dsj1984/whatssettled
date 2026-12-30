import type { Job } from '@whatssettled/core/jobs';
import { expect, it } from 'vitest';
import { answerAgent } from './agent.ts';
import { memoryDesk, remote } from './desk/testing.ts';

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
  const call = async (name: string, args: object) => {
    const request = new Request('https://my.example.com/mcp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name, arguments: args },
      }),
    });
    const reply = await answerAgent(request, setup, { user, agent });
    const { result } = (await reply.json()) as { result: { content: [{ text: string }] } };
    return result.content[0].text;
  };
  const answer = (n: number) => ({
    answers: [{ job: `year-P${n}`, result: 'no_single_year', reason: 'Many steps.' }],
  });

  expect(await call('next_jobs', { count: 2 })).toContain('year-P2');
  const first = await call('send_answers', answer(1));
  expect(first).toContain('Not answered yet: year-P2');
  expect(first).not.toContain('call next_jobs again');
  const last = await call('send_answers', answer(2));
  expect(last).toContain('call next_jobs again');
  expect(await call('next_jobs', { count: 2 })).toContain('year-P3');
});

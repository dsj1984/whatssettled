import type { Job } from '@whatssettled/core/jobs';
import { beforeEach, expect, it } from 'vitest';
import { ANSWERS, type Answer, type AskedQuestion, type Company } from './desk/answers.ts';
import type { Desk, Task } from './desk/desk.ts';
import { memoryDesk, remote } from './desk/testing.ts';
import { brief } from './prompt.ts';
import { sendAnswers } from './work.ts';

const NOW = Date.UTC(2027, 0, 1);
const QUOTE = 'Whether listeners hear a machine as a person remains an open question.';
const JOB: Extract<Job, { kind: 'passage' }> = {
  id: 'passage-pmc1',
  kind: 'passage',
  problem: null,
  title: 'Voices of machines',
  question: null,
  fields: ['psychology'],
  paper: {
    id: 'PMC1',
    doi: '10.1000/a',
    title: 'Voices of machines',
    authors: 'Wu and Cai',
    published: '2026-04-14',
    license: 'CC-BY-4.0',
    summary: 'We review voices.',
    passages: [`Voices differ. ${QUOTE} It matters.`],
  },
};
const ASKED: AskedQuestion = {
  result: 'question',
  question: 'Do listeners hear a machine as a person?',
  quote: QUOTE,
  topic: 'Voices of machines',
  looked_at: ['https://a.example/'],
  reason: 'No later work answers it.',
};
const weigh = (holds: 'yes' | 'no'): Answer => ({
  holds,
  looked_at: ['https://a.example/'],
  reason: 'A later review answers it.',
});

let desk: Desk;
let accounts: number;
const person = () =>
  desk.signIn({
    provider: 'github',
    account: String(++accounts),
    current: null,
    token_hash: `hash-${accounts}`,
    expires_at: NOW + 1000,
    now: NOW,
  }).user;
const take = (user: string, company: Company = 'openai') => {
  const taken = desk.take({ user, company, kinds: ['passage'], count: 1, agent: null, now: NOW });
  return taken.ok ? taken.tasks : [];
};
const noWeb = (() => Promise.reject(new Error('Nothing is fetched'))) as typeof fetch;
const send = async (user: string, answer: Answer) => {
  const tools = { desk: remote(desk), fetch: noWeb, now: () => NOW, statements: '' };
  return (await sendAnswers(tools, user, null, [{ job: JOB.id, ...answer }]))[0];
};

beforeEach(() => {
  accounts = 0;
  desk = memoryDesk();
  desk.sync([JOB], NOW);
});

it('counts a question once a second agent agrees', async () => {
  const finder = person();
  expect(take(finder)).toMatchObject([{ asks: 'passage', asked: null }]);
  expect(await send(finder, ASKED)).toMatchObject({ ok: true, outcome: 'waiting' });
  expect(desk.foundQuestions()).toEqual([]);
  const second = person();
  expect(take(second, 'meta')).toEqual([]);
  expect(take(second)).toMatchObject([{ asks: 'weigh', asked: ASKED, find: null }]);
  expect(await send(second, weigh('yes'))).toMatchObject({ ok: true, outcome: 'confirmed' });
  expect(desk.foundQuestions()).toMatchObject([{ asked: ASKED, job: { id: JOB.id } }]);
  expect(desk.results()).toEqual([]);
});

it('tells the next agent why a question was refused', async () => {
  const finder = person();
  take(finder);
  await send(finder, ASKED);
  const second = person();
  take(second);
  await send(second, weigh('no'));
  const [next] = take(person());
  expect(next).toMatchObject({
    asks: 'passage',
    refused_questions: [{ question: ASKED.question, reason: 'A later review answers it.' }],
  });
  expect(brief([next as Task])).toContain('A later review answers it.');
  expect(desk.foundQuestions()).toEqual([]);
});

it('ends with one "none"', async () => {
  const finder = person();
  take(finder);
  expect(await send(finder, { result: 'none', reason: 'Only flaws.' })).toMatchObject({ ok: true });
  expect(desk.job(JOB.id)).toMatchObject({ state: 'confirmed', result: { asked: null } });
});

it('needs words of the paper that call it open, and a question that stands alone', async () => {
  const finder = person();
  take(finder);
  const problem = async (change: Partial<AskedQuestion>) => {
    const sent = await send(finder, { ...ASKED, ...change });
    return sent && !sent.ok ? sent.problem : null;
  };
  expect(await problem({ quote: 'This remains an open question.' })).toMatch(/not in one/);
  expect(await problem({ quote: 'Voices differ.' })).toMatch(/call it open/);
  expect(await problem({ question: 'What does this paper ask?' })).toMatch(/without the paper/);
  expect(await problem({ question: 'Do listeners hear a person' })).toMatch(/question mark/);
  expect(await problem({})).toBeNull();
});

it('shows each agent the passages, and an example that fits the form', () => {
  const task: Task = {
    job: JOB,
    asks: 'passage',
    company: 'openai',
    find: null,
    draft: null,
    refused: null,
    list: null,
    refused_lists: [],
    asked: null,
    refused_questions: [],
    text: null,
    helper: null,
    expires_at: 0,
  };
  for (const one of [task, { ...task, asks: 'weigh' as const, asked: ASKED }]) {
    const text = brief([one]);
    expect(text).toContain(`Passage 1: Voices differ. ${QUOTE}`);
    const example = JSON.parse(/ {2}Answer: (\{.*\})/.exec(text)?.[1] as string);
    const filled = JSON.parse(JSON.stringify(example).replaceAll('https://…', 'https://a.example'));
    expect(ANSWERS[one.asks].safeParse(filled).error).toBeUndefined();
  }
});

import type { Job } from '@whatssettled/core/jobs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ANSWERS, type Answer, type Company, type FoundList } from './desk/answers.ts';
import type { Desk, Task } from './desk/desk.ts';
import { memoryDesk, remote } from './desk/testing.ts';
import { isClosed } from './lists.ts';
import { brief } from './prompt.ts';
import { sendAnswers } from './work.ts';

const NOW = Date.UTC(2027, 0, 1);
const JOB: Extract<Job, { kind: 'source' }> = {
  id: 'source-ecology-open-2027-01',
  kind: 'source',
  problem: null,
  title: 'Open questions in Ecology',
  question: null,
  fields: ['ecology'],
  way: 'search',
  holds: 'open',
  subject: 'Ecology',
  page: null,
  known: [{ name: 'A list that we read', url: 'https://known.example/list' }],
};
const PAGE = 'https://society.example/questions';
const LIST: FoundList = {
  result: 'list',
  name: 'Fifty questions',
  source_url: PAGE,
  quote: 'Here are fifty open questions on how forests grow.',
  publisher: 'A society',
  holds: 'open',
  entries: 50,
  examples: ['Why do trees stop growing?', 'How do roots find water?'],
  license: 'CC BY 4.0',
  reason: 'We have few on forests.',
};
const NONE: Answer = { result: 'none', looked_at: ['https://a.example/'], reason: 'Nothing.' };
const vet = (holds: 'yes' | 'no' | 'unsure'): Answer => ({
  holds,
  looked_at: [PAGE],
  reason: 'It also asks why leaves fall.',
});

let desk: Desk;
let accounts: number;
let robots: string;
const fetcher = (async (url: string) => {
  const { pathname } = new URL(url);
  const body = pathname === '/robots.txt' ? robots : `${'Forests. '.repeat(90)}${LIST.quote}`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain' } });
}) as typeof fetch;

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
  const taken = desk.take({ user, company, kinds: ['source'], count: 1, agent: null, now: NOW });
  return taken.ok ? taken.tasks : [];
};
const send = async (user: string, answer: Answer) => {
  const tools = { desk: remote(desk), fetch: fetcher, now: () => NOW, statements: '' };
  return (await sendAnswers(tools, user, null, [{ job: JOB.id, ...answer }]))[0];
};

beforeEach(() => {
  accounts = 0;
  robots = 'User-agent: *\nDisallow: /private';
  desk = memoryDesk({ checksOwn: ['github:1'] });
  desk.sync([JOB], NOW);
  desk.setKnownLists(
    ['known.example/list', 'whole.example/*'],
    ['23 unsolved problems in hydrology'],
  );
});

describe('a list that an agent found', () => {
  it('counts once a second agent opened it and agrees', async () => {
    person();
    const finder = person();
    expect(take(finder)).toMatchObject([{ asks: 'source', list: null }]);
    expect(await send(finder, LIST)).toMatchObject({ ok: true, outcome: 'waiting' });
    expect(desk.foundLists()).toMatchObject([{ checked: false, list: LIST }]);
    expect(take(finder, 'anthropic')).toEqual([]);
    const second = person();
    for (const mild of ['meta', 'xai', 'google'] as const) expect(take(second, mild)).toEqual([]);
    expect(take(second)).toMatchObject([{ asks: 'vet', list: LIST, find: null }]);
    expect(await send(second, vet('yes'))).toMatchObject({ ok: true, outcome: 'confirmed' });
    expect(desk.foundLists()).toMatchObject([{ checked: true }]);
    expect(desk.job(JOB.id)?.state).toBe('confirmed');
    // Only the page of finds tells of it.
    expect(desk.results()).toEqual([]);
  });

  it('may be checked by an AI of another company, for a chosen account', async () => {
    const owner = person();
    take(owner);
    await send(owner, LIST);
    expect(take(owner)).toEqual([]);
    expect(take(owner, 'anthropic')).toMatchObject([{ asks: 'vet' }]);
  });

  it('is no news under another address when an agent found it before', async () => {
    const other = { ...JOB, id: 'source-botany-open-2027-01' };
    desk.sync([JOB, other], NOW);
    const finder = person();
    const name = 'Fifty open questions on how forests grow';
    desk.take({
      user: finder,
      company: 'openai',
      kinds: ['source'],
      count: 2,
      agent: null,
      now: NOW,
    });
    expect(await send(finder, { ...LIST, name })).toMatchObject({ ok: true });
    const again = { job: other.id, ...LIST, name: `${name} (copy)`, source_url: `${PAGE}/copy` };
    const tools = { desk: remote(desk), fetch: fetcher, now: () => NOW, statements: '' };
    const [sent] = await sendAnswers(tools, finder, null, [again]);
    expect(sent).toMatchObject({ ok: false, problem: expect.stringMatching(/found this list/) });
  });

  it('is gone when it is refused, and the next agent hears why', async () => {
    const finder = person();
    take(finder);
    await send(finder, LIST);
    const second = person();
    take(second);
    await send(second, vet('no'));
    expect(desk.foundLists()).toEqual([]);
    expect(take(person())).toMatchObject([
      { asks: 'source', refused_lists: [{ url: PAGE, reason: 'It also asks why leaves fall.' }] },
    ]);
  });

  it('has to be new, to be there, and to be open to programs', async () => {
    const finder = person();
    take(finder);
    const problem = async (change: Partial<FoundList>) => {
      const sent = await send(finder, { ...LIST, ...change });
      return sent && !sent.ok ? sent.problem : null;
    };
    expect(await problem({ source_url: 'https://www.known.example/list/' })).toMatch(
      /We read this/,
    );
    expect(await problem({ source_url: 'https://whole.example/a/b' })).toMatch(/We read this/);
    expect(await problem({ name: 'The 23 Unsolved Problems in Hydrology (UPH)' })).toMatch(
      /We read this/,
    );
    expect(await problem({ quote: 'Words that nobody wrote there.' })).toMatch(/not on that page/);
    expect(await problem({ source_url: 'https://society.example/private/1' })).toMatch(/robots/);
    expect(await problem({})).toBeNull();
  });

  it('is not needed: "none" ends the job', async () => {
    const finder = person();
    take(finder);
    expect(await send(finder, NONE)).toMatchObject({ outcome: 'confirmed' });
    expect(desk.job(JOB.id)).toMatchObject({ state: 'confirmed', result: { list: null } });
  });
});

it('is no job for somebody whose answers have not proved right', () => {
  desk = memoryDesk({ needed: 3 });
  desk.sync([JOB], NOW);
  expect(take(person())).toEqual([]);
});

it('tells an agent what to answer, in a form that we can read', () => {
  const task: Task = {
    job: JOB,
    asks: 'source',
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
  const judge = {
    ...JOB,
    way: 'judge' as const,
    page: { name: 'A paper', url: 'https://doi.org/10.1000/a' },
  };
  for (const [one, words] of [
    [task, 'https://known.example/list'],
    [{ ...task, job: judge }, 'https://doi.org/10.1000/a'],
    [{ ...task, asks: 'vet' as const, list: LIST }, 'Why do trees stop growing?'],
  ] as const) {
    const text = brief([one]);
    expect(text).toContain(words);
    const example = JSON.parse(/ {2}Answer: (\{.*\})/.exec(text)?.[1] as string);
    const filled = JSON.parse(JSON.stringify(example).replaceAll('https://…', 'https://a.example'));
    expect(ANSWERS[one.asks].safeParse(filled).error).toBeUndefined();
  }
  // Whoever searches may see all that we hold. Whoever judges one paper needs only that.
  expect(brief([task])).toContain('https://whatssettled.com/api/v1/fields');
  expect(brief([{ ...task, job: judge }])).not.toContain('/api/v1/fields');
});

it('reads robots.txt as RFC 9309 says', () => {
  const rules = `User-agent: GPTBot
User-agent: Other
Disallow: /

User-agent: * # everybody
Disallow: /search*.pdf$
Disallow: /data
Allow: /data/open`;
  expect(isClosed(rules, '/')).toBe(false);
  expect(isClosed(rules, '/data/1')).toBe(true);
  expect(isClosed(rules, '/data/open/1')).toBe(false);
  expect(isClosed(rules, '/search/a.pdf')).toBe(true);
  expect(isClosed(rules, '/search/a.pdf?x')).toBe(false);
  expect(isClosed(`${rules}\nUser-agent: whatssettled-bot\nDisallow: /`, '/')).toBe(true);
  expect(isClosed('User-agent: *\nDisallow:', '/')).toBe(false);
});

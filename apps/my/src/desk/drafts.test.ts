import type { Job } from '@whatssettled/core/jobs';
import { beforeEach, describe, expect, it } from 'vitest';
import { EXPLAIN_JOB, SAMPLE_DRAFT, SAMPLE_JOBS } from '../testing.ts';
import type { Answer, Company } from './answers.ts';
import { Desk, MANY_WAITING } from './desk.ts';
import { decideDraft } from './drafts.ts';
import type { Given } from './rules.ts';
import { memoryDesk, memoryStore } from './testing.ts';

const NOW = Date.UTC(2026, 11, 30);
const { id } = EXPLAIN_JOB;
const EVERYBODY = Array.from({ length: 20 }, (_, n) => `github:${n + 1}`);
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
  const taken = desk.take({ user, company, kinds: ['explain'], count: 5, agent: null, now: NOW });
  return taken.ok ? taken.tasks : [];
};
const send = (user: string, answer: Answer) =>
  desk.answer({ user, job: id, model: null, answer, quote: 'none', now: NOW });
const yes: Answer = {
  holds: 'yes',
  issues: [],
  looked_at: ['https://a.example/'],
  reason: 'Fine.',
};
const no: Answer = {
  holds: 'no',
  issues: [{ type: 'overclaim', quote: 'It must be a whole number', reason: 'Too much.' }],
  looked_at: [],
  reason: 'Wrong.',
};
const unsure: Answer = { holds: 'unsure', issues: [], looked_at: [], reason: 'No page opened.' };
const cannot: Answer = { result: 'cannot', reason: 'No page says it.' };
const drafted = (company?: Company) => {
  const user = person();
  expect(take(user, company)).toMatchObject([{ asks: 'explain', draft: null }]);
  send(user, SAMPLE_DRAFT);
  return user;
};

beforeEach(() => {
  accounts = 0;
  desk = memoryDesk({ checksOwn: ['github:1'], vouched: EVERYBODY });
  desk.sync([EXPLAIN_JOB], NOW);
});

describe('an explanation', () => {
  it('passes once another person’s agent finds nothing wrong', () => {
    person();
    const writer = drafted();
    expect(take(writer)).toEqual([]);
    expect(take(writer, 'anthropic')).toEqual([]);
    const checker = person();
    expect(take(checker)).toMatchObject([{ asks: 'check', draft: SAMPLE_DRAFT }]);
    expect(desk.passedDrafts(0, 1)).toEqual([]);
    expect(send(checker, yes)).toBe('confirmed');
    expect(desk.history(writer, 1)[0]?.outcome).toBe('confirmed');
    expect(desk.passedDrafts(NOW, 1)).toEqual([
      { job: EXPLAIN_JOB, draft: SAMPLE_DRAFT, company: 'openai', decided_at: NOW },
    ]);
    expect(desk.passedDrafts(NOW + 1, 1)).toEqual([]);
    expect(desk.results()).toEqual([]);
  });

  it('lets a chosen account check with an AI of another company, and nobody else', () => {
    const owner = drafted('openai');
    expect(take(owner, 'openai')).toEqual([]);
    expect(take(owner, 'anthropic')).toMatchObject([{ asks: 'check' }]);
    expect(send(owner, yes)).toBe('confirmed');
  });

  it('passes only when the owner vouches for its writer or its checker', () => {
    desk = memoryDesk({ vouched: ['github:1'] });
    desk.sync([EXPLAIN_JOB], NOW);
    const owner = person();
    drafted();
    const friend = person();
    expect(take(friend)).toMatchObject([{ asks: 'check' }]);
    expect(send(friend, yes)).toBe('waiting');
    expect(desk.passedDrafts(0, 1)).toEqual([]);
    // Another yes from a stranger would change nothing.
    expect(take(person())).toEqual([]);
    expect(take(owner)).toMatchObject([{ asks: 'check' }]);
    expect(send(owner, yes)).toBe('confirmed');
    expect(desk.passedDrafts(0, 1)).toHaveLength(1);
  });

  it('by the owner passes with the yes of anybody trusted', () => {
    desk = memoryDesk({ vouched: ['github:1'] });
    desk.sync([EXPLAIN_JOB], NOW);
    drafted();
    const friend = person();
    take(friend);
    expect(send(friend, yes)).toBe('confirmed');
  });

  it('goes with its writer while it waits, so nobody comes back to pass their own', () => {
    const writer = drafted();
    const checker = person();
    take(checker);
    desk.deleteUser(writer, NOW);
    expect(send(checker, yes)).toBeNull();
    accounts = 0;
    expect(take(person())).toMatchObject([{ asks: 'explain', draft: null }]);
  });

  it('leaves the check of a deleted text without a vote', () => {
    const writer = drafted();
    const checker = person();
    take(checker);
    send(checker, unsure);
    desk.deleteUser(writer, NOW);
    expect(desk.history(checker, 1)[0]?.outcome).toBe('no_vote');
    expect(desk.job(id)?.state).toBe('open');
  });

  it.each(['meta', 'xai'] as const)('is written by %s too, and never checked by it', (company) => {
    drafted(company);
    const checker = person();
    expect(take(checker, company)).toEqual([]);
    expect(take(checker, 'openai')).toMatchObject([{ asks: 'check' }]);
  });

  it('goes to Muse for short questions first, and never for a named theorem', () => {
    const from = (name: string, url: string) => ({
      ...EXPLAIN_JOB,
      id: `explain-P${name}-00000000`,
      source: { name, url },
    });
    const folder =
      'https://github.com/google-deepmind/formal-conjectures/blob/main/FormalConjectures';
    const theorem = from('1', 'https://1000-plus.github.io/all#Q1');
    const older = from('2', `${folder}/OEIS/1.lean`);
    const short = from('3', `${folder}/Mathoverflow/1.lean`);
    desk = memoryDesk({ vouched: EVERYBODY });
    desk.sync([theorem, older, short], NOW);
    const first = (company: Company) =>
      desk.take({
        user: person(),
        company,
        kinds: ['explain'],
        count: 1,
        agent: null,
        now: NOW,
      });
    expect(first('meta')).toMatchObject({ tasks: [{ job: { id: short.id } }] });
    expect(first('meta')).toMatchObject({ tasks: [{ job: { id: older.id } }] });
    expect(first('meta')).toMatchObject({ tasks: [] });
    expect(first('openai')).toMatchObject({ tasks: [{ job: { id: theorem.id } }] });
  });

  it.each([
    [[yes], 'open'],
    [[no], 'open'],
    [[yes, yes], 'confirmed'],
    [[yes, no], 'open'],
  ] as const)('needs another yes after one that Muse gave before: %#', (checks, state) => {
    const given = (at: string, company: string, answer: Answer, about: string | null): Given => ({
      id: at,
      user: at,
      trusted: true,
      vouched: true,
      company,
      about,
      quote: 'none',
      answer,
    });
    const companies = ['meta', 'openai'];
    const decision = decideDraft([
      given('draft', 'anthropic', SAMPLE_DRAFT, null),
      ...checks.map((answer, at) => given(`check${at}`, companies[at] as string, answer, 'draft')),
    ]);
    expect(decision.state).toBe(state);
    expect(decision.about).toBe(checks.length === 1 && checks[0] === yes ? 'draft' : null);
  });

  it('is not for an AI that wrote none that passed and passes nearly everything', () => {
    const checker = person();
    expect(take(checker, 'google')).toEqual([]);
    drafted();
    expect(take(checker, 'google')).toEqual([]);
    expect(take(checker, 'anthropic')).toMatchObject([{ asks: 'check' }]);
  });

  it('comes last for a company whose explanations pile up without a check', () => {
    const jobs = Array.from({ length: MANY_WAITING + 1 }, (_, n) => ({
      ...EXPLAIN_JOB,
      id: `explain-P${n + 1}-aaaaaaaa`,
      problem: `P${n + 1}`,
      priority: 1,
    }));
    const other = { ...(SAMPLE_JOBS.find(({ kind }) => kind === 'year') as Job), priority: 4 };
    desk.sync([...jobs, other], NOW);
    const writer = person();
    const next = (company: Company) => {
      const ask = { user: writer, company, count: 1, agent: null, now: NOW };
      const taken = desk.take({ ...ask, kinds: ['explain', 'year'] });
      return taken.ok ? taken.tasks[0]?.job.id : undefined;
    };
    for (let n = 0; n < MANY_WAITING; n++) {
      const job = next('openai') ?? '';
      expect(job).toMatch(/^explain/);
      desk.answer({
        user: writer,
        job,
        model: null,
        answer: SAMPLE_DRAFT,
        quote: 'none',
        now: NOW,
      });
    }
    expect(next('openai')).toBe(other.id);
    desk.giveBack(writer);
    expect(next('meta')).toMatch(/^explain/);
  });

  it('stays open for the others when one agent cannot write it', () => {
    const user = person();
    take(user);
    expect(send(user, cannot)).toBe('no_vote');
    expect(take(user)).toEqual([]);
    expect(take(user, 'anthropic')).toMatchObject([{ asks: 'explain' }]);
    desk.giveBack(user);
    expect(take(person())).toMatchObject([{ asks: 'explain' }]);
  });

  it('goes back with its faults when it is refused, also to its writer', () => {
    person();
    const writer = drafted();
    const checker = person();
    take(checker);
    expect(send(checker, no)).toBe('confirmed');
    expect(desk.history(writer, 1)[0]?.outcome).toBe('not_confirmed');
    expect(take(writer)).toMatchObject([
      { asks: 'explain', refused: { draft: SAMPLE_DRAFT, issues: [{ type: 'overclaim' }] } },
    ]);
  });

  it('stops after three that failed', () => {
    for (let round = 0; round < 3; round++) {
      drafted();
      const checker = person();
      take(checker);
      send(checker, no);
    }
    expect(desk.job(id)?.state).toBe('disputed');
    expect(take(person())).toEqual([]);
  });

  it('is not asked again of who could not write or judge it', () => {
    const first = person();
    take(first);
    expect(send(first, cannot)).toBe('no_vote');
    expect(take(first)).toEqual([]);
    person();
    drafted();
    const checker = person();
    take(checker);
    expect(send(checker, unsure)).toBe('no_vote');
    expect(take(checker)).toEqual([]);
    expect(take(person())).toMatchObject([{ asks: 'check' }]);
  });

  it('is written by one agent at a time', () => {
    take(person());
    expect(take(person())).toEqual([]);
  });

  it('is not for people whose answers have not proved right', () => {
    desk = new Desk(memoryStore(), { random: () => 1 });
    desk.sync([EXPLAIN_JOB, ...SAMPLE_JOBS], NOW);
    expect(take(person())).toEqual([]);
  });
});

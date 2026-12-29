import type { Job, JobKind } from '@whatssettled/core/jobs';
import { beforeEach, describe, expect, it } from 'vitest';
import { type Answer, type Company, readAnswer } from './answers.ts';
import type { Desk } from './desk.ts';
import { migrate } from './store.ts';
import { memoryDesk, memoryStore } from './testing.ts';

const NOW = Date.UTC(2026, 11, 29);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const shared = { title: 'A question', question: null, fields: ['mathematics'] };
const claimJob = (n: number): Job => ({
  ...shared,
  id: `claim-P${n}`,
  kind: 'claim',
  problem: `P${n}`,
  entry: `e-${n}`,
});
const yearJob = (n: number, fields = ['mathematics']): Job => ({
  ...shared,
  id: `year-P${n}`,
  kind: 'year',
  problem: `P${n}`,
  fields,
});
const newsJob: Job = {
  ...shared,
  id: 'news-P9-2026-12',
  kind: 'news',
  problem: 'P9',
  since: '2026-12-01',
};

const reason = 'Because.';
const verdict = (value: 'full' | 'part' | 'no' | 'unsure'): Answer => ({ verdict: value, reason });
const year = (value: number): Answer => ({
  result: 'year',
  year_announced: value,
  year_published: value + 1,
  source_url: 'https://a.example/1',
  quote: `In ${value}.`,
  reason,
});
const find = (url = 'https://a.example/new'): Answer => ({
  found: true,
  date: '2026-12-14',
  source_url: url,
  quote: 'It is proved.',
  looked_at: [],
  reason,
});
const nothing: Answer = {
  found: false,
  looked_at: ['https://a.example/1', 'https://a.example/2'],
  reason,
};
const look = (holds: 'yes' | 'no' | 'unsure'): Answer => ({ holds, reason });

let desk: Desk;
let accounts = 0;
const person = () =>
  desk.signIn({
    provider: 'github',
    account: String(++accounts),
    current: null,
    token_hash: `hash-${accounts}`,
    expires_at: NOW + DAY,
    now: NOW,
  }).user;
const take = (
  user: string,
  company: Company = 'openai',
  more: { count?: number; agent?: string; kinds?: JobKind[]; now?: number } = {},
) => {
  const taken = desk.take({
    user,
    company,
    kinds: more.kinds ?? ['claim', 'year', 'news'],
    count: more.count ?? 1,
    agent: more.agent ?? null,
    now: more.now ?? NOW,
  });
  return taken.ok ? taken.tasks : taken.why;
};
const ids = (tasks: ReturnType<typeof take>) =>
  typeof tasks === 'string' ? tasks : tasks.map(({ job }) => job.id);
const send = (user: string, job: string, answer: Answer, now = NOW) =>
  desk.answer({ user, job, model: null, answer, quote: 'found', now });
/** A new person takes the only job and answers it. */
const give = (answer: Answer, company: Company = 'openai') => {
  const user = person();
  const [id] = ids(take(user, company)) as string[];
  if (!id) throw new Error('No job left');
  return { user, outcome: send(user, id, answer) };
};
const outcomeOf = (user: string) => desk.history(user, 1)[0]?.outcome;

beforeEach(() => {
  desk = memoryDesk();
});

describe('deciding a proof', () => {
  beforeEach(() => void desk.sync([claimJob(1)], NOW));

  it('needs two people with agents of two companies', () => {
    const first = give(verdict('full'));
    expect(first.outcome).toBe('waiting');
    expect(ids(take(person(), 'openai'))).toEqual([]);
    expect(give(verdict('full'), 'google').outcome).toBe('confirmed');
    expect(outcomeOf(first.user)).toBe('confirmed');
    expect(desk.job('claim-P1')).toMatchObject({ state: 'confirmed', result: { verdict: 'full' } });
    expect(ids(take(person(), 'xai'))).toEqual([]);
  });

  it('counts no vote when an agent cannot tell', () => {
    expect(give(verdict('unsure')).outcome).toBe('no_vote');
    expect(give(verdict('no'), 'google').outcome).toBe('waiting');
    expect(give(verdict('no'), 'openai').outcome).toBe('confirmed');
  });

  it('stops as a disagreement after five answers', () => {
    give(verdict('full'));
    give(verdict('unsure'), 'google');
    give(verdict('unsure'), 'meta');
    give(verdict('no'), 'xai');
    expect(give(verdict('part'), 'anthropic').outcome).toBe('disputed');
    expect(desk.job('claim-P1')).toMatchObject({ state: 'disputed', result: null });
  });
});

describe('deciding a year', () => {
  beforeEach(() => void desk.sync([yearJob(1)], NOW));

  it('needs two people with the same year', () => {
    const wrong = give(year(1998));
    give(year(1999));
    expect(give(year(1999)).outcome).toBe('confirmed');
    expect(outcomeOf(wrong.user)).toBe('not_confirmed');
    expect(desk.job('year-P1')?.result).toEqual({
      year: 1999,
      year_published: 2000,
      source_url: 'https://a.example/1',
    });
  });

  it('can find that there is no single year', () => {
    const none = { result: 'no_single_year', reason } as const;
    give(none);
    expect(give(none).outcome).toBe('confirmed');
    expect(desk.job('year-P1')?.result).toEqual({
      year: null,
      year_published: null,
      source_url: null,
    });
  });
});

describe('a quote that is not on its page', () => {
  it('counts beside one that is, but not beside another like it', () => {
    desk.sync([yearJob(1)], NOW);
    const sendMissing = () => {
      const user = person();
      take(user);
      const answer = year(1999);
      return desk.answer({ user, job: 'year-P1', model: null, answer, quote: 'missing', now: NOW });
    };
    expect(sendMissing()).toBe('waiting');
    expect(sendMissing()).toBe('waiting');
    expect(give(year(1999)).outcome).toBe('confirmed');
  });
});

describe('deciding news', () => {
  beforeEach(() => void desk.sync([newsJob], NOW));

  it('believes "nothing" from two people', () => {
    expect(give(nothing).outcome).toBe('waiting');
    expect(give(nothing).outcome).toBe('confirmed');
    expect(desk.job(newsJob.id)?.result).toEqual({ found: false });
  });

  it('has a second person look at a find', () => {
    const finder = give(find());
    const second = person();
    const [task] = take(second) as Exclude<ReturnType<typeof take>, string>;
    expect(task).toMatchObject({
      asks: 'review',
      find: { url: 'https://a.example/new', quote: 'It is proved.' },
    });
    expect(send(second, newsJob.id, look('yes'))).toBe('confirmed');
    expect(outcomeOf(finder.user)).toBe('confirmed');
    expect(desk.job(newsJob.id)?.result).toMatchObject({ found: true, date: '2026-12-14' });
  });

  it('goes on after a find that does not hold', () => {
    const finder = give(find());
    expect(give(look('no')).outcome).toBe('confirmed');
    expect(outcomeOf(finder.user)).toBe('not_confirmed');
    give(nothing);
    expect(give(nothing).outcome).toBe('confirmed');
  });

  it('shows no words of another person that no program saw on the page', () => {
    const finder = person();
    take(finder);
    desk.answer({
      user: finder,
      job: newsJob.id,
      model: null,
      answer: find(),
      quote: 'not_checked',
      now: NOW,
    });
    const [task] = take(person()) as Exclude<ReturnType<typeof take>, string>;
    expect(task?.find?.quote).toBeNull();
  });
});

describe('handing out jobs', () => {
  it('lets the kinds take turns and gives nobody the same job twice', () => {
    desk.sync([claimJob(1), claimJob(2), yearJob(1), yearJob(2)], NOW);
    const user = person();
    expect(ids(take(user, 'openai', { count: 2 }))).toEqual(['claim-P1', 'year-P1']);
    send(user, 'claim-P1', verdict('full'));
    send(user, 'year-P1', year(1999));
    expect(ids(take(user, 'openai', { count: 5 }))).toEqual(['claim-P2', 'year-P2']);
  });

  it('puts jobs that wait for a second answer first', () => {
    desk.sync([yearJob(1), yearJob(2)], NOW);
    const early = person();
    take(early, 'openai', { count: 2 });
    send(early, 'year-P2', year(1999));
    expect(ids(take(person()))).toEqual(['year-P2']);
  });

  it('keeps to the fields and kinds that a person allows', () => {
    desk.sync([yearJob(1), yearJob(2, ['physics']), claimJob(3)], NOW);
    const user = person();
    desk.saveSettings(user, { kinds: ['year'], fields: ['physics'], weekly_limit: 5 });
    expect(ids(take(user, 'openai', { count: 5 }))).toEqual(['year-P2']);
  });

  it('takes back a job after a day, and drops the texts with it', () => {
    desk.sync([yearJob(1)], NOW);
    const user = person();
    take(user);
    desk.keepText(user, 'year-P1', 'Long.');
    expect(desk.held(user, null, NOW)[0]?.text).toBe('Long.');
    expect(send(user, 'year-P1', year(1999), NOW + DAY + 1)).toBeNull();
    expect(
      (take(user, 'openai', { now: NOW + DAY + 1 }) as { text: string | null }[])[0]?.text,
    ).toBeNull();
  });

  it('refuses an answer to a job that a person does not have', () => {
    desk.sync([yearJob(1)], NOW);
    expect(send(person(), 'year-P1', year(1999))).toBeNull();
  });

  it('stops connected agents at the weekly limit, and everything on a pause', () => {
    desk.sync([yearJob(1), yearJob(2)], NOW);
    const user = person();
    desk.saveSettings(user, { kinds: ['year'], fields: [], weekly_limit: 1 });
    expect(ids(take(user, 'openai', { agent: 'a' }))).toEqual(['year-P1']);
    expect(ids(take(user, 'openai', { agent: 'a' }))).toEqual(['year-P1']);
    send(user, 'year-P1', year(1999));
    expect(take(user, 'openai', { agent: 'a' })).toBe('limit');
    expect(ids(take(user))).toEqual(['year-P2']);
    desk.setPaused(user, true);
    expect(desk.held(user, null, NOW)).toEqual([]);
    expect(take(user)).toBe('paused');
  });
});

describe('the list from the site', () => {
  it('drops jobs that are gone, keeps those with answers, and reopens one that returns', () => {
    desk.sync([yearJob(1), yearJob(2)], NOW);
    const { user } = give(year(1999));
    expect(desk.sync([yearJob(3)], NOW)).toEqual({ added: 1, changed: 0, gone: 2 });
    expect(desk.job('year-P1')?.state).toBe('gone');
    expect(desk.job('year-P2')).toBeNull();
    expect(desk.history(user, 1)).toHaveLength(1);
    desk.sync([yearJob(1), yearJob(3)], NOW);
    expect(desk.job('year-P1')?.state).toBe('open');
  });

  it('refuses a list that lost most of its jobs', () => {
    const many = Array.from({ length: 200 }, (_, n) => yearJob(n + 1));
    desk.sync(many, NOW);
    expect(() => desk.sync(many.slice(0, 50), NOW)).toThrow(/keeps only 50 of 200/);
    expect(desk.listJobs({ kind: null, state: 'open', page: 1 }).total).toBe(200);
  });
});

describe('connected agents', () => {
  it('stops one that was removed, and gives its jobs back', () => {
    desk.sync([yearJob(1)], NOW);
    const user = person();
    const agent = desk.addAgent(user, 'Claude', 'anthropic', NOW);
    expect(desk.useAgent(user, agent, NOW + 1)).toMatchObject({
      name: 'Claude',
      last_used: NOW + 1,
    });
    expect(desk.useAgent(person(), agent, NOW)).toBeNull();
    take(user, 'anthropic', { agent });
    desk.removeAgent(user, agent);
    expect(desk.useAgent(user, agent, NOW)).toBeNull();
    expect(desk.held(user, agent, NOW)).toEqual([]);
  });
});

describe('people', () => {
  const account = (provider: 'github' | 'google', number: string, current: string | null) =>
    desk.signIn({
      provider,
      account: number,
      current,
      token_hash: `${provider}${number}`,
      expires_at: NOW + DAY,
      now: NOW,
    });

  it('links a second account, and leads both to the same person', () => {
    const { user } = account('github', 'x', null);
    expect(account('google', 'y', user)).toEqual({ user, is_taken: false });
    expect(account('google', 'y', null).user).toBe(user);
    expect(desk.user(user)?.providers).toEqual(['github', 'google']);
    const other = account('github', 'z', null).user;
    expect(account('google', 'y', other)).toEqual({ user: other, is_taken: true });
  });

  it('ends a session on time and on sign-out', () => {
    const { user } = account('github', 'x', null);
    expect(desk.userBySession('githubx', NOW)?.id).toBe(user);
    expect(desk.userBySession('githubx', NOW + DAY)).toBeNull();
    desk.signOut('githubx');
    expect(desk.userBySession('githubx', NOW)).toBeNull();
  });

  // A new column about a person: check pages/public.ts first, then add it here.
  it('keeps about a person only what the privacy page says', () => {
    const store = memoryStore();
    migrate(store);
    const columns = store
      .all(
        `SELECT m.name AS name, group_concat(c.name, ' ') AS columns
         FROM sqlite_schema AS m, pragma_table_info(m.name) AS c
         WHERE m.type = 'table' GROUP BY m.name ORDER BY m.name`,
      )
      .map(({ name, columns }) => [name, columns]);
    expect(Object.fromEntries(columns)).toEqual({
      agents: 'id user_id name company created_at last_used',
      answers: 'id job_id user_id company model agent_id about answer quote outcome sent_at',
      facts: 'name value',
      identities: 'provider account user_id',
      jobs: 'id kind title fields rank payload state about result answers decided_at',
      leases: 'job_id user_id about company agent_id text expires_at',
      sessions: 'token_hash user_id expires_at',
      steps: 'step',
      users: 'id created_at paused kinds fields weekly_limit',
    });
  });

  it('forgets who somebody was, and keeps the answers', () => {
    desk.sync([yearJob(1)], NOW);
    const { user } = give(year(1999));
    expect(desk.exportUser(user).answers).toHaveLength(1);
    expect(desk.exportUser(user).joined_at).toBe(NOW);
    desk.deleteUser(user);
    expect(desk.user(user)).toBeNull();
    expect(desk.history(user, 1)).toEqual([]);
    expect(desk.job('year-P1')?.answers).toBe(1);
    expect(give(year(1999)).outcome).toBe('confirmed');
  });
});

describe('reading an answer', () => {
  const ok = {
    result: 'year',
    year_announced: 1999,
    source_url: 'https://a.example/1',
    quote: 'In 1999.',
    reason,
  };
  it.each([
    ['year', ok, true],
    ['year', { ...ok, year_announced: null }, false],
    ['year', { ...ok, quote: 'word '.repeat(61) }, false],
    ['year', { ...ok, source_url: 'https://www.lefttosolve.com/x' }, false],
    ['year', { ...ok, source_url: 'javascript:alert(1)' }, false],
    ['year', { result: 'not_found', year: null, source_url: null, quote: null, reason }, true],
    ['news', { found: false, reason }, false],
    ['news', { found: true, reason }, false],
    ['claim', { verdict: 'maybe', reason }, false],
    ['review', { holds: 'yes', reason }, true],
  ] as const)('%s %j: %s', (kind, value, isOk) => {
    expect(readAnswer(kind, value).ok).toBe(isOk);
  });

  it('drops what nobody asked for', () => {
    const read = readAnswer('review', { holds: 'yes', reason, email: 'a@b.example' });
    expect(read).toEqual({ ok: true, answer: { holds: 'yes', reason } });
  });
});

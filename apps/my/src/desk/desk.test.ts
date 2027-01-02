import type { Job, JobKind } from '@whatssettled/core/jobs';
import { beforeEach, describe, expect, it } from 'vitest';
import { EXPLAIN_JOB, SAMPLE_DRAFT } from '../testing.ts';
import { type Answer, type Company, readAnswer } from './answers.ts';
import { Desk, PACE, REVIEWER } from './desk.ts';
import { grade, type Known, type Sample } from './samples.ts';
import { DEFAULTS } from './settings.ts';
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

describe('who is at work', () => {
  const MINUTE = 60_000;
  const agentOf = (user: string, now = NOW) => {
    const agent = desk.addAgent(user, 'Codex', 'openai', now);
    desk.useAgent(user, agent, now);
    return agent;
  };

  it('counts agents and not jobs, and says what they do but not whose they are', () => {
    desk.sync([claimJob(1), yearJob(2, ['physics']), yearJob(3, ['physics'])], NOW);
    expect(desk.atWork(NOW)).toEqual({ agents: 0, fields: {}, jobs: [], last: null });
    const [first, second] = [person(), person()];
    take(first, 'openai', { agent: agentOf(first), kinds: ['year'], count: 2 });
    take(second, 'openai', { agent: agentOf(second), kinds: ['claim'], now: NOW + 1 });
    // Copied by hand, so no agent is known to work on it.
    take(person());
    const { agents, fields, jobs } = desk.atWork(NOW + 1);
    expect({ agents, fields }).toEqual({ agents: 2, fields: { physics: 1, mathematics: 1 } });
    expect(jobs).toHaveLength(3);
    expect(jobs[0]).toEqual({
      kind: 'claim',
      is_review: false,
      problem: 'P1',
      question: 'A question',
      field: 'mathematics',
    });
  });

  it('still counts an agent between two jobs, and none that stopped or was silent', () => {
    desk.sync([yearJob(1), yearJob(2)], NOW);
    const user = person();
    const agent = agentOf(user);
    take(user, 'openai', { agent, kinds: ['year'] });
    expect(desk.atWork(NOW + 9 * MINUTE).agents).toBe(1);
    expect(desk.atWork(NOW + 11 * MINUTE).agents).toBe(0);
    send(user, 'year-P1', year(1999), NOW + MINUTE);
    const between = desk.atWork(NOW + 2 * MINUTE);
    expect(between).toMatchObject({ agents: 1, fields: { mathematics: 1 }, jobs: [] });
    expect(between.last).toMatchObject({ kind: 'year', problem: 'P1' });
    expect(desk.atWork(NOW + 4 * MINUTE).agents).toBe(0);
    take(user, 'openai', { agent, kinds: ['year'], now: NOW + 4 * MINUTE });
    expect(desk.atWork(NOW + 4 * MINUTE).agents).toBe(1);
    desk.setPaused(user, true);
    expect(desk.atWork(NOW + 4 * MINUTE).agents).toBe(0);
  });
});

describe('deciding a proof', () => {
  beforeEach(() => void desk.sync([claimJob(1)], NOW));

  it('needs two people with agents of two companies', () => {
    const first = give(verdict('full'));
    expect(first.outcome).toBe('waiting');
    expect(ids(take(person(), 'openai'))).toEqual([]);
    expect(give(verdict('full'), 'google').outcome).toBe('confirmed');
    expect(outcomeOf(first.user)).toBe('confirmed');
    expect(desk.job('claim-P1')).toMatchObject({
      state: 'confirmed',
      result: { verdict: 'full', people: 2 },
    });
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
      is_quote_found: true,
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
      is_quote_found: false,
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

describe('two AIs of the owner', () => {
  const MUTE = { model: null, now: NOW } as const;
  let owner: string;
  const does = (company: Company, answer: Answer) => {
    const [task] = take(owner, company) as Exclude<ReturnType<typeof take>, string>;
    if (!task) return null;
    expect(task).toMatchObject({ asks: task.job.kind, find: null });
    return desk.answer({ ...MUTE, user: owner, job: task.job.id, answer, quote: 'found' });
  };
  beforeEach(() => {
    desk = memoryDesk({ checksOwn: [`github:${accounts + 1}`] });
    owner = person();
  });

  it.each([
    ['a proof', claimJob(1), verdict('no'), { verdict: 'no', people: 1 }],
    ['a year', yearJob(1), year(1999), { year: 1999, year_published: 2000 }],
    ['nothing new', newsJob, nothing, { found: false }],
    ['the same find', newsJob, find(), { found: true, date: '2026-12-14' }],
  ])('confirm %s', (_, job, answer, result) => {
    desk.sync([job], NOW);
    expect(does('openai', answer)).toBe('waiting');
    expect(does('openai', answer)).toBeNull();
    expect(does('anthropic', answer)).toBe('confirmed');
    expect(desk.job(job.id)).toMatchObject({ state: 'confirmed', result });
  });

  it('know one paper at two addresses', () => {
    desk.sync([newsJob], NOW);
    does('anthropic', find('https://arxiv.org/abs/2612.00001'));
    expect(does('openai', find('https://arxiv.org/pdf/2612.00001v2'))).toBe('confirmed');
  });

  it('leave the job to another person when they disagree', () => {
    desk.sync([yearJob(1)], NOW);
    does('openai', year(1998));
    expect(does('anthropic', year(1999))).toBe('waiting');
    for (const company of ['openai', 'anthropic'] as const) {
      expect(ids(take(owner, company))).toEqual([]);
    }
    expect(give(year(1999)).outcome).toBe('confirmed');
  });

  describe('and the order of jobs', () => {
    const KINDS: JobKind[] = ['claim', 'year', 'news', 'explain'];
    const urgent = { ...newsJob, priority: 1 };
    /** What one agent after the other gets, until nothing is left. */
    const line = (user: string, company: Company, kinds = KINDS) => {
      const given: string[] = [];
      for (let n = 0; n < 9; n += 1) {
        given.push(...ids(take(user, company, { kinds, agent: `${company}-${n}` })));
      }
      desk.giveBack(user);
      return given;
    };
    beforeEach(() => {
      desk = memoryDesk({
        checksOwn: [`github:${accounts + 1}`],
        vouched: [`github:${accounts + 1}`],
      });
      owner = person();
      desk.sync([yearJob(1), claimJob(2), EXPLAIN_JOB], NOW);
      take(owner, 'openai', { kinds: KINDS, count: 3 });
      send(owner, EXPLAIN_JOB.id, SAMPLE_DRAFT);
      send(owner, 'year-P1', year(1999));
      send(owner, 'claim-P2', verdict('no'));
      desk.sync([urgent, yearJob(1), yearJob(8), claimJob(2), claimJob(9), EXPLAIN_JOB], NOW);
    });
    const begun = ['claim-P2', 'year-P1'];
    const fresh = [urgent.id, 'claim-P9', 'year-P8'];

    it('gives Claude first what only it can finish', () => {
      expect(line(owner, 'anthropic')).toEqual([EXPLAIN_JOB.id, ...begun, ...fresh]);
    });

    it('gives the other AIs of the owner what nobody began', () => {
      for (const company of ['openai', 'meta'] as const) {
        expect(line(owner, company)).toEqual(fresh);
      }
    });

    it('lets everybody else confirm before they begin something', () => {
      expect(line(person(), 'meta')).toEqual([...begun, ...fresh]);
      expect(line(person(), 'openai')).toEqual([EXPLAIN_JOB.id, 'year-P1', ...fresh]);
    });
  });

  it('are only Codex and Claude', () => {
    desk.sync([yearJob(1)], NOW);
    does('openai', year(1999));
    for (const company of ['google', 'meta', 'xai'] as const) {
      expect(ids(take(owner, company))).toEqual([]);
    }
  });

  it('confirm nothing for anybody else', () => {
    desk.sync([yearJob(1)], NOW);
    const { user } = give(year(1999));
    expect(ids(take(user, 'anthropic'))).toEqual([]);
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

  it('hands out the highest priority first, and begun work before that', () => {
    const jobs = [yearJob(1), yearJob(2), claimJob(3), claimJob(4)];
    const sync = (priorities: number[]) =>
      desk.sync(
        jobs.map((job, n) => ({ ...job, priority: priorities[n] ?? 3 })),
        NOW,
      );
    sync([4, 2, 2, 1]);
    const first = person();
    expect(ids(take(first, 'openai', { count: 4 }))).toEqual([
      'claim-P4',
      'claim-P3',
      'year-P2',
      'year-P1',
    ]);
    desk.giveBack(first);
    // A new list can change the order.
    sync([1, 2, 3, 4]);
    expect(ids(take(first, 'openai', { count: 1 }))).toEqual(['year-P1']);
    desk.giveBack(first);
    take(first, 'openai', { count: 4 });
    desk.answer({
      user: first,
      job: 'claim-P4',
      model: null,
      answer: verdict('full'),
      quote: 'none',
      now: NOW,
    });
    expect(ids(take(person(), 'anthropic', { count: 2 }))).toEqual(['claim-P4', 'year-P1']);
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
  });

  it('hands out nothing after a stop, and still takes the answer that was being written', () => {
    desk.sync([yearJob(1), yearJob(2)], NOW);
    const user = person();
    take(user, 'openai', { agent: 'a' });
    desk.setPaused(user, true);
    expect(take(user, 'openai', { agent: 'a' })).toBe('paused');
    expect(send(user, 'year-P1', year(1999))).not.toBeNull();
  });

  it('gives a new person fewer jobs a day', () => {
    const many = Array.from({ length: PACE.new + 5 }, (_, n) => yearJob(n + 1));
    desk = memoryDesk({ needed: 1 });
    desk.sync(many, NOW);
    const user = person();
    for (let n = 1; n <= PACE.new; n++) {
      expect(ids(take(user))).toHaveLength(1);
      send(user, `year-P${n}`, year(1999));
    }
    expect(take(user)).toBe('today');
    expect(take(user, 'openai', { now: NOW + DAY + 1 })).toHaveLength(1);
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
  it('keeps about a person only what the privacy policy says', () => {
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
      answers: 'id job_id user_id company model agent_id about answer quote outcome sent_at test',
      facts: 'name value',
      identities: 'provider account user_id',
      jobs: 'id kind title fields rank payload state about result answers decided_at known priority',
      leases: 'job_id user_id about company agent_id text expires_at helper',
      sessions: 'token_hash user_id expires_at',
      steps: 'step',
      users: 'id created_at paused kinds fields weekly_limit',
    });
  });

  it('finds what a person answered to a job without reading all their answers', () => {
    const store = memoryStore();
    migrate(store);
    const plan = store.all(
      `EXPLAIN QUERY PLAN SELECT id FROM jobs WHERE NOT EXISTS (
         SELECT 1 FROM answers WHERE job_id = jobs.id AND user_id = 'a')`,
    );
    expect(plan.map(({ detail }) => detail).join()).toContain('(job_id=? AND user_id=?)');
  });

  it('forgets who somebody was, and keeps the answers', () => {
    desk.sync([yearJob(1)], NOW);
    const { user } = give(year(1999));
    expect(desk.exportAnswers(user, 1)).toHaveLength(1);
    expect(desk.exportUser(user).joined_at).toBe(NOW);
    desk.deleteUser(user, NOW);
    expect(desk.user(user)).toBeNull();
    expect(desk.history(user, 1)).toEqual([]);
    // It waited for a second one, which its sender could now give as another person.
    expect(desk.job('year-P1')?.answers).toBe(0);
    expect(give(year(1999)).outcome).toBe('waiting');
    const last = give(year(1999));
    expect(last.outcome).toBe('confirmed');
    desk.deleteUser(last.user, NOW);
    expect(desk.job('year-P1')).toMatchObject({ state: 'confirmed', answers: 2 });
  });
});

describe('the overview of jobs', () => {
  it('counts what is left, who has some now, and what each day brought', () => {
    desk.sync([claimJob(1), claimJob(2), yearJob(1)], NOW);
    const first = person();
    take(first, 'openai', { kinds: ['year'] });
    send(first, 'year-P1', year(1999));
    const second = person();
    const later = { now: NOW + DAY };
    take(second, 'google', { kinds: ['year'], ...later });
    send(second, 'year-P1', year(1999), later.now);
    take(second, 'google', { kinds: ['claim'], count: 2, ...later });

    const during = desk.jobsOverview(later.now);
    const waits = { first: 0, ai: 0, person: 0 };
    const none = { left: 0, waits, out: 0, done: 0, disputed: 0 };
    expect(during.kinds).toEqual([
      { ...none, kind: 'claim', left: 2, waits: { ...waits, first: 2 }, out: 2 },
      { ...none, kind: 'year', done: 1 },
      { ...none, kind: 'news' },
      { ...none, kind: 'explain' },
      { ...none, kind: 'source' },
      { ...none, kind: 'passage' },
    ]);
    expect(during.ais.find(({ company }) => company === 'google')).toEqual({
      company: 'google',
      now: [{ kind: 'claim', is_check: false, n: 2 }],
      answers: 1,
      last_at: later.now,
      ready: { first: 0, checks: 0 },
    });
    expect(during.days).toEqual([
      { date: '2026-12-29', kind: 'year', answers: 1, done: 0 },
      { date: '2026-12-30', kind: 'year', answers: 1, done: 1 },
    ]);
    expect(during.left).toEqual({ '2026-12-29': { claim: 2, year: 1 } });
    desk.sync([claimJob(1), claimJob(2)], NOW + DAY);
    expect(desk.jobsOverview(NOW).left).toEqual({
      '2026-12-29': { claim: 2, year: 1 },
      '2026-12-30': { claim: 2 },
    });
    desk.sync([claimJob(1), claimJob(2)], NOW + DAY + 1);
    expect(desk.jobsOverview(NOW).counts).toEqual([
      { at: NOW, open: { claim: 2, year: 1 }, done: {} },
      { at: NOW + DAY, open: { claim: 2 }, done: { year: 1 } },
    ]);
  });

  it('leaves out test jobs, and jobs whose time is over', () => {
    desk.sync([claimJob(1)], NOW);
    const user = person();
    const agent = desk.addAgent(user, 'Codex', 'openai', NOW);
    take(user, 'openai', { agent });
    const nowAt = (at: number) => desk.jobsOverview(at).ais.flatMap(({ now }) => now);
    expect(nowAt(NOW)).toEqual([{ kind: 'claim', is_check: false, n: 1 }]);
    expect(nowAt(NOW + 2 * HOUR)).toEqual([]);
    desk = memoryDesk({ random: () => 0 });
    desk.sync([claimJob(1)], NOW);
    desk.setSamples([{ job: claimJob(2), known: { verdict: 'full' } }], NOW);
    const tested = person();
    expect(ids(take(tested))).toEqual(['claim-P2']);
    send(tested, 'claim-P2', verdict('full'));
    const { kinds, days } = desk.jobsOverview(NOW);
    expect(kinds[0]).toMatchObject({ left: 1, waits: { first: 1 }, out: 0 });
    expect([nowAt(NOW), days]).toEqual([[], []]);
  });

  it('tells what each job waits for, and what the owner’s AIs could do', () => {
    accounts = 100;
    desk = memoryDesk({ checksOwn: ['github:101'] });
    desk.sync([claimJob(1), yearJob(1), newsJob, EXPLAIN_JOB], NOW);
    const owner = person();
    const waits = () =>
      Object.fromEntries(desk.jobsOverview(NOW).kinds.map((each) => [each.kind, each.waits]));
    const ready = (company: Company) =>
      desk.jobsOverview(NOW).ais.find((each) => each.company === company)?.ready;
    expect(ready('anthropic')).toEqual({ first: 4, checks: 0 });
    expect(ready('google')).toEqual({ first: 3, checks: 0 });

    take(owner, 'openai', { kinds: ['claim'] });
    send(owner, 'claim-P1', verdict('full'));
    take(owner, 'openai', { kinds: ['year'] });
    send(owner, 'year-P1', year(1999));
    take(owner, 'openai', { kinds: ['explain'] });
    send(owner, EXPLAIN_JOB.id, SAMPLE_DRAFT);
    expect(waits()).toMatchObject({
      claim: { first: 0, ai: 1, person: 0 },
      year: { first: 0, ai: 1, person: 0 },
      news: { first: 1, ai: 0, person: 0 },
      explain: { first: 0, ai: 1, person: 0 },
    });
    expect(ready('openai')).toEqual({ first: 1, checks: 0 });
    expect(ready('anthropic')).toEqual({ first: 1, checks: 3 });
    expect(ready('meta')).toEqual({ first: 1, checks: 0 });

    // When the two do not agree, only somebody else can help.
    take(owner, 'anthropic', { kinds: ['year'] });
    send(owner, 'year-P1', year(2001));
    expect(waits()).toMatchObject({ year: { first: 0, ai: 0, person: 1 } });
  });
});

describe('the settings of the owner', () => {
  const ready = () => desk.jobsOverview(NOW).settings;

  it('hold a kind back from everybody, and still take the answers that are out', () => {
    desk.sync([claimJob(1), yearJob(1)], NOW);
    const user = person();
    expect(ids(take(user, 'openai', { kinds: ['claim'] }))).toEqual(['claim-P1']);
    desk.setSettings({ ...DEFAULTS, off: ['claim'] });
    expect(ready().off).toEqual(['claim']);
    expect(send(user, 'claim-P1', verdict('full'))).toBe('waiting');
    expect(ids(take(person(), 'google', { count: 5 }))).toEqual(['year-P1']);
  });

  it('put a kind before all others, also before work that somebody began, or after them', () => {
    desk.sync([claimJob(1), yearJob(1), newsJob], NOW);
    const user = person();
    take(user, 'openai', { kinds: ['claim'] });
    send(user, 'claim-P1', verdict('full'));
    const first = () => {
      const taken = ids(take(person(), 'google'));
      desk.sync([claimJob(1), yearJob(1), newsJob], NOW + 2 * DAY);
      return taken;
    };
    expect(first()).toEqual(['claim-P1']);
    desk.setSettings({ ...DEFAULTS, order: { year: 'first' } });
    expect(first()).toEqual(['year-P1']);
    desk.setSettings({ ...DEFAULTS, order: { claim: 'last', year: 'last' } });
    expect(first()).toEqual(['news-P9-2026-12']);
  });

  it('decide what the AIs of one company get', () => {
    desk.sync([claimJob(1), EXPLAIN_JOB], NOW);
    const all = { kinds: ['claim', 'explain'] as JobKind[], count: 5 };
    desk.setSettings({ ...DEFAULTS, withheld: { openai: { answers: ['claim'], checks: [] } } });
    const writer = person();
    expect(ids(take(writer, 'openai', all))).toEqual([EXPLAIN_JOB.id]);
    send(writer, EXPLAIN_JOB.id, SAMPLE_DRAFT);
    expect(ids(take(person(), 'meta', all))).toEqual(['claim-P1', EXPLAIN_JOB.id]);
    desk.sync([claimJob(1), EXPLAIN_JOB], NOW + 2 * DAY);
    desk.setSettings({ ...DEFAULTS, withheld: { meta: { answers: [], checks: ['explain'] } } });
    expect(ids(take(person(), 'meta', all))).toEqual(['claim-P1']);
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

describe('jobs whose answer we know', () => {
  const samples = (count: number): Sample[] =>
    Array.from({ length: count }, (_, n) => ({
      job: yearJob(100 + n),
      known: { year: 1900 },
    }));
  const REAL = [1, 2, 3].map((n) => yearJob(n));
  /** Each person gets only test jobs, until the chance is changed. */
  let chance = 0;
  beforeEach(() => {
    chance = 0;
    desk = memoryDesk({ needed: 3, random: () => chance });
    desk.sync(REAL, NOW);
    desk.setSamples(samples(8), NOW);
  });
  const test = (user: string, value: number, now = NOW) => {
    const [id = ''] = ids(take(user, 'openai', { now })) as string[];
    expect(id).toMatch(/^year-P10\d$/);
    return { id, outcome: send(user, id, year(value), now) };
  };

  it('gives a reviewer only these, again each day, and never trusts them', () => {
    const { user } = desk.signIn({
      provider: REVIEWER,
      account: 'reviewer',
      current: null,
      token_hash: 'review',
      expires_at: NOW + 1,
      now: NOW,
    });
    chance = 1;
    for (const now of [NOW, NOW + 25 * HOUR]) {
      const given = ids(take(user, 'meta', { count: 5, now })) as string[];
      expect(given).toHaveLength(5);
      for (const id of given) {
        expect(id).toMatch(/^year-P10\d$/);
        send(user, id, year(1900), now);
      }
      expect(ids(take(user, 'meta', { count: 5, now }))).toHaveLength(3);
      desk.giveBack(user);
    }
    expect(desk.isTrusted(user)).toBe(false);
    expect(desk.atWork(NOW + 25 * HOUR)).toMatchObject({ agents: 0, last: null });
  });
  const real = (user: string, value: number) => {
    chance = 1;
    expect(ids(take(user))).toEqual(['year-P1']);
    const outcome = send(user, 'year-P1', year(value));
    chance = 0;
    return outcome;
  };
  const pass = (user: string) => {
    for (let n = 0; n < 3; n++) test(user, 1900);
  };

  it('gives more jobs a day with every step of right answers, unless too many were wrong', () => {
    desk.setSamples(samples(100), NOW);
    const [steady, mixed] = [person(), person()];
    expect(desk.pace(steady)).toBe(PACE.new);
    const tests = (user: string, count: number, value: number) => {
      for (let n = 0; n < count; n++) {
        const now = NOW + n * DAY;
        const [id = ''] = ids(take(user, 'openai', { now })) as string[];
        send(user, id, year(value), now);
      }
    };
    tests(steady, 3, 1900);
    expect(desk.pace(steady)).toBe(1000);
    tests(steady, 72, 1900);
    expect(desk.pace(steady)).toBe(2500);
    tests(mixed, 10, 1900);
    tests(mixed, 10, 1700);
    tests(mixed, 70, 1900);
    expect(desk.pace(mixed)).toBe(1000);
  });

  it('gives a named account the most, but only once it is trusted', () => {
    desk = memoryDesk({ needed: 3, random: () => chance, top: ['github:boss'] });
    desk.sync(REAL, NOW);
    desk.setSamples(samples(8), NOW);
    const { user } = desk.signIn({
      provider: 'github',
      account: 'boss',
      current: null,
      token_hash: 'boss',
      expires_at: NOW + DAY,
      now: NOW,
    });
    expect(desk.pace(user)).toBe(PACE.new);
    pass(user);
    expect(desk.pace(user)).toBe(PACE.top);
  });

  it('decides a real job only with people who got three right, also afterwards', () => {
    const [early, late] = [person(), person()];
    expect(real(early, 1999)).toBe('waiting');
    expect(real(late, 1999)).toBe('waiting');
    pass(early);
    expect(desk.job('year-P1')?.state).toBe('open');
    pass(late);
    expect(desk.job('year-P1')).toMatchObject({ state: 'confirmed', result: { year: 1999 } });
  });

  it('takes a result back when somebody starts to get them wrong', () => {
    const [one, other] = [person(), person()];
    for (const user of [one, other]) {
      pass(user);
      real(user, 1999);
    }
    expect(desk.job('year-P1')?.state).toBe('confirmed');
    test(one, 1700);
    expect(desk.job('year-P1')?.state).toBe('confirmed');
    test(one, 1700);
    expect(desk.job('year-P1')).toMatchObject({ state: 'open', result: null });
  });

  it('forgives bad luck after many right answers, but not somebody who turns careless', () => {
    desk.setSamples(samples(100), NOW);
    const user = person();
    let day = 0;
    const tests = (count: number, value: number) => {
      for (let n = 0; n < count; n++) {
        const now = NOW + day++ * DAY;
        const [id = ''] = ids(take(user, 'openai', { now })) as string[];
        send(user, id, year(value), now);
      }
    };
    tests(40, 1900);
    // Six misses in the newest 20, which took everything back once.
    for (let n = 0; n < 6; n++) {
      tests(2, 1900);
      tests(1, 1700);
    }
    expect(desk.isTrusted(user)).toBe(true);
    tests(8, 1700);
    expect(desk.isTrusted(user)).toBe(false);
  });

  it('decides everything again once when its rules change', () => {
    const store = memoryStore();
    const open = () => new Desk(store, { needed: 0, random: () => 1 });
    desk = open();
    desk.sync([yearJob(1)], NOW);
    for (const user of [person(), person()]) {
      take(user);
      send(user, 'year-P1', year(1999));
    }
    const reopen = () => store.all("UPDATE jobs SET state = 'open', result = NULL");
    reopen();
    expect(open().job('year-P1')?.state).toBe('open');
    store.all("UPDATE facts SET value = '1' WHERE name = 'rules'");
    expect(open().job('year-P1')).toMatchObject({ state: 'confirmed', result: { year: 1999 } });
  });

  it('gives no jobs for a week to somebody who gets most of them wrong', () => {
    const user = person();
    for (let n = 0; n < 6; n++) test(user, n < 2 ? 1900 : 1700);
    expect(take(user)).toBe('careless');
    expect(ids(take(user, 'openai', { now: NOW + 7 * DAY + 1 }))).toHaveLength(1);
  });

  it('looks like any other job, and says a day later how it went', () => {
    const user = person();
    const { id, outcome } = test(user, 1900);
    expect(outcome).toBe('waiting');
    expect(desk.job(id)).toMatchObject({ state: 'open', result: null });
    expect(JSON.stringify(desk.exportAnswers(user, 1))).not.toContain('right');
    expect(desk.listJobs({ kind: null, state: 'open', page: 1 }).total).toBe(REAL.length);
    desk.sync(REAL, NOW + DAY);
    expect(outcomeOf(user)).toBe('confirmed');
    expect(desk.exportAnswers(user, 1)[0]).toMatchObject({ known_answer: 'right' });
  });

  it('gives nobody the same one twice, and real jobs when none is left', () => {
    desk.setSamples(samples(1), NOW);
    const user = person();
    test(user, 1900);
    expect(ids(take(user))).toEqual(['year-P1']);
  });

  it('becomes a real job when nobody knows the answer any more', () => {
    const user = person();
    const { id } = test(user, 1900);
    desk.sync([...REAL, yearJob(Number(id.slice(6)))], NOW);
    chance = 1;
    expect(ids(take(person(), 'openai', { count: 5 }))).toContain(id);
  });

  it.each([
    [{ year: 1900 }, year(1901), 'right'],
    [{ year: 1900 }, year(1899), 'right'],
    [{ year: 1900 }, year(1903), 'wrong'],
    [{ year: 1900 }, { result: 'not_found', reason }, 'none'],
    [{ verdict: 'full' }, verdict('full'), 'right'],
    [{ verdict: 'full' }, verdict('part'), 'wrong'],
    [{ verdict: 'no' }, verdict('part'), 'right'],
    [{ verdict: 'no' }, verdict('full'), 'wrong'],
    [{ verdict: 'no' }, verdict('unsure'), 'none'],
  ] as [Known, Answer, string][])('grades %j', (known, answer, result) => {
    expect(grade(known, answer)).toBe(result);
  });
});

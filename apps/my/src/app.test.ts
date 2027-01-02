import type { AuthRequest } from '@cloudflare/workers-oauth-provider';
import type { Job } from '@whatssettled/core/jobs';
import { VOLUNTEER_RESULTS } from '@whatssettled/core/volunteer-results';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, type Setup } from './app.ts';
import type { Desk } from './desk/desk.ts';
import { memoryDesk, remote } from './desk/testing.ts';
import {
  callTool,
  EXPLAIN_JOB,
  SAMPLE_DRAFT,
  SAMPLE_ENTRY,
  SAMPLE_JOBS,
  SAMPLE_SOURCE,
} from './testing.ts';

const ORIGIN = 'https://my.example.com';
const NOW = Date.UTC(2026, 11, 29);
const PAGE = `<html><head><title>x</title></head><body><p>${'Words. '.repeat(100)}The proof was announced in&nbsp;1976 by two people.</p></body></html>`;

let desk: Desk;
let setup: Setup;
let account: number;
let grants: string[];
let connected: string;
let web: Record<string, () => Response>;

beforeEach(() => {
  desk = memoryDesk();
  desk.sync(SAMPLE_JOBS, NOW);
  desk.setFields({ mathematics: 'Mathematics' });
  account = 1;
  web = {
    'https://github.test/login/oauth/access_token': () => Response.json({ access_token: 't' }),
    'https://api.github.test/user': () =>
      Response.json({ id: account, login: 'x', email: 'a@b.example' }),
    'https://left.test/api/problems/odd-sum': () => Response.json(SAMPLE_ENTRY),
    'https://news.example/four': () =>
      new Response(PAGE, { headers: { 'Content-Type': 'text/html' } }),
  };
  const request = { scope: ['jobs'] } as unknown as AuthRequest;
  const headers = new Headers({ 'Set-Cookie': '__Host-oauth-consent=1; Path=/' });
  grants = [];
  setup = {
    oauth: {
      parseAuthRequest: async () => request,
      describeConsent: async () => ({
        clientId: 'x',
        clientName: 'Claude <b>',
        clientDomain: 'claude.ai',
        redirectUri: 'https://claude.ai/back',
        redirectHost: 'claude.ai',
        redirectIsLoopback: false,
        scope: ['jobs'],
      }),
      beginConsent: async () => ({ handle: 'handle', headers }),
      approveConsent: async () => ({ request, headers }),
      denyConsent: async () => ({ request, headers, redirectTo: 'https://claude.ai/back?error=1' }),
      completeAuthorization: async ({ metadata, userId }) => {
        connected = userId;
        grants.push(metadata.agent);
        return { redirectTo: 'https://claude.ai/back?code=1' };
      },
      listUserGrants: async (userId) => ({
        items: grants.map((agent) => ({
          id: agent,
          clientId: 'x',
          userId,
          scope: [],
          metadata: { agent },
          createdAt: 0,
        })),
      }),
      revokeGrant: async (id) => {
        grants = grants.filter((grant) => grant !== id);
      },
    },
    desk: remote(desk),
    fetch: (async (input: string) =>
      web[input]?.() ?? new Response('', { status: 404 })) as typeof fetch,
    now: () => NOW,
    statements: 'https://left.test',
    open: true,
    allowed: ['github:1'],
    isOverLimit: async () => false,
    auth: {
      origin: ORIGIN,
      github: { id: 'gh', secret: 's' },
      github_site: 'https://github.test',
      github_api: 'https://api.github.test',
    },
  };
});

/** A browser that keeps its cookies. */
class Visitor {
  readonly #app = createApp(() => setup);
  readonly cookies = new Map<string, string>();

  async ask(path: string, form?: Record<string, string>, headers: Record<string, string> = {}) {
    const response = await this.#app.request(`${ORIGIN}${path}`, {
      method: form ? 'POST' : 'GET',
      headers: {
        Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; '),
        ...(form && { Origin: ORIGIN }),
        ...headers,
      },
      ...(form && { body: new URLSearchParams(form) }),
    });
    for (const line of response.headers.getSetCookie()) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(line) as unknown as [string, string, string];
      if (/max-age=0/i.test(line)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    return response;
  }

  async signIn(next = '') {
    const start = await this.ask(`/auth/github${next}`);
    const state = new URL(start.headers.get('Location') as string).searchParams.get('state');
    return this.ask(`/auth/github/callback?code=c&state=${state}`);
  }
}

const visitor = async (number: number) => {
  account = number;
  const someone = new Visitor();
  expect((await someone.signIn()).headers.get('Location')).toBe('/work');
  return someone;
};

/** An AI app of this person, connected as they would do it. */
const agentOf = async (someone: Visitor, company = 'openai') => {
  await someone.ask('/authorize', { handle: 'handle', decision: 'approve', company });
  const caller = { user: connected, agent: grants.at(-1) as string };
  const tools = { ...setup, origin: ORIGIN };
  return {
    take: (count = 3) => callTool(tools, caller, 'next_jobs', { count }),
    send: (answers: object[]) => callTool(tools, caller, 'send_answers', { answers }),
  };
};

describe('signing in', () => {
  it('asks for no scope, and keeps only the number of the account', async () => {
    const someone = new Visitor();
    const start = await someone.ask('/auth/github');
    const { origin, searchParams } = new URL(start.headers.get('Location') as string);
    expect(origin).toBe('https://github.test');
    expect(searchParams.get('scope')).toBeNull();
    expect(searchParams.get('code_challenge_method')).toBe('S256');
    expect(searchParams.get('redirect_uri')).toBe(`${ORIGIN}/auth/github/callback`);
    const user = await visitor(7);
    const mine = await (await user.ask('/settings/data.json')).json();
    expect(mine).toMatchObject({ accounts: [{ provider: 'github', account: '7' }], answers: [] });
    expect(JSON.stringify(mine)).not.toContain('a@b.example');
  });

  it('sets a cookie that scripts and other sites cannot use', async () => {
    const response = await new Visitor().signIn();
    const session = response.headers
      .getSetCookie()
      .find((line) => line.startsWith('__Host-session'));
    expect(session).toMatch(/Path=\/.*HttpOnly.*Secure.*SameSite=Lax/i);
  });

  it('refuses a callback that this browser did not begin', async () => {
    const someone = new Visitor();
    expect((await someone.ask('/auth/github/callback?code=c&state=x')).status).toBe(400);
    await someone.ask('/auth/github');
    expect((await someone.ask('/auth/github/callback?code=c&state=x')).status).toBe(400);
    expect(someone.cookies.size).toBe(0);
  });

  it('never leads to another site', async () => {
    for (const next of ['https://evil.example', '//evil.example', '/\\evil.example']) {
      const response = await new Visitor().signIn(`?next=${encodeURIComponent(next)}`);
      expect(response.headers.get('Location')).toBe('/work');
    }
  });

  it('says so when the provider fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    web['https://github.test/login/oauth/access_token'] = () => Response.json({ error: 'bad' });
    const refused = await new Visitor().signIn();
    expect(refused.status).toBe(400);
    expect(await refused.text()).toContain('did not answer as expected: bad.');
  });

  it('has no button and no address for a provider that is not set up', async () => {
    expect(await (await new Visitor().ask('/')).text()).not.toContain('Google');
    expect((await new Visitor().ask('/auth/google')).status).toBe(404);
  });

  it('refuses a form from another site', async () => {
    const someone = await visitor(1);
    const response = await someone.ask(
      '/settings/delete',
      { sure: 'yes' },
      { Origin: 'https://evil.example' },
    );
    expect(response.status).toBe(403);
    expect((await someone.ask('/settings')).status).toBe(200);
  });
});

describe('before it opens', () => {
  beforeEach(() => {
    setup.open = false;
  });

  it('shows strangers only the front page', async () => {
    const someone = new Visitor();
    for (const path of [
      '/jobs',
      '/jobs/claim-P1',
      '/results.json',
      '/work',
      '/contributions',
      '/settings',
    ]) {
      expect((await someone.ask(path)).headers.get('Location')).toBe('/');
    }
    const front = await someone.ask('/');
    expect(front.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(await front.text()).toContain('Not open yet');
    expect((await someone.ask('/privacy')).headers.get('Location')).toBe(
      'https://whatssettled.com/privacy',
    );
  });

  it('says whether the jobs still arrive', async () => {
    const health = await (await new Visitor().ask('/health.json')).json();
    expect(health).toEqual({
      open_jobs: 3,
      test_jobs: 0,
      minutes_since_sync: 0,
      minutes_since_backup: null,
    });
  });

  it('tells the site what agents do, asking the desk once for many visitors', async () => {
    setup.open = true;
    const asked = vi.spyOn(desk, 'atWork');
    const visitor = new Visitor();
    const response = await visitor.ask('/now.json');
    expect(await response.json()).toEqual({ agents: 0, fields: {}, jobs: [], last: null });
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=20');
    await visitor.ask('/now.json');
    expect(asked).toHaveBeenCalledTimes(1);
    setup.now = () => NOW + 20_000;
    await visitor.ask('/now.json');
    expect(asked).toHaveBeenCalledTimes(2);
  });

  it('keeps nothing about a stranger who signs in, and lets the owner in', async () => {
    account = 2;
    const someone = new Visitor();
    expect((await someone.signIn()).status).toBe(403);
    expect(someone.cookies.size).toBe(0);
    expect(desk.knows('github', '2')).toBe(false);
    await visitor(1);
  });

  it('turns away an account made for the occasion, and nobody who came before', async () => {
    const made = (days: number) => () =>
      Response.json({ id: account, created_at: new Date(Date.now() - days * 86_400_000) });
    setup.open = true;
    account = 7;
    web['https://api.github.test/user'] = made(40);
    expect((await new Visitor().signIn()).status).toBe(302);
    web['https://api.github.test/user'] = made(3);
    expect((await new Visitor().signIn()).status).toBe(302);
    account = 8;
    expect((await new Visitor().signIn()).status).toBe(403);
    expect(desk.knows('github', '8')).toBe(false);
  });
});

describe('work', () => {
  const answers = (
    source = 'https://news.example/four',
    quote = 'announced in 1976 by two people',
  ) => [
    { job: 'claim-P1', model: 'gpt-6', verdict: 'full', reason: 'Same question.' },
    {
      job: 'year-P2',
      model: 'gpt-6',
      result: 'year',
      year_announced: 1976,
      year_published: 1977,
      source_url: source,
      quote,
      reason: 'It says so.',
    },
    {
      job: 'news-P3-2026-12',
      found: false,
      looked_at: ['https://a.example/1', 'https://a.example/2'],
      reason: 'Nothing.',
    },
  ];

  it('shows a published result to the person it names, and to nobody else', async () => {
    const [result] = VOLUNTEER_RESULTS;
    const { account: named } = result?.person ?? {};
    const theirs = await visitor(Number(named?.split(':')[1]));
    const link = `https://whatssettled.com/p/${result?.problem}#volunteers`;
    const page = await (await theirs.ask('/contributions')).text();
    expect(page).toContain(link);
    expect(page).toContain('Not confirmed by a mathematician');
    const mine = await (await theirs.ask('/settings/data.json')).json();
    expect(mine).toMatchObject({ published_results: [{ problem: result?.problem }] });
    expect(await (await (await visitor(1)).ask('/contributions')).text()).not.toContain(link);
  });

  it('goes from taking jobs to a confirmed result', async () => {
    const one = await visitor(1);
    const agent = await agentOf(one);
    const text = await agent.take();
    expect(text).toContain('Is the sum of two odd integers always even?');
    expect(text).toContain('The proof shows that the Lean statement is TRUE.');
    expect((await agent.send(answers())).match(/: kept\./g)).toHaveLength(3);

    const second = await agentOf(await visitor(2), 'google');
    await second.take();
    await second.send(answers());
    const mine = await (await one.ask('/contributions')).text();
    expect(mine).toContain('Your agents did 3 jobs');
    expect(mine).toContain('<b>3</b>confirmed');
    expect(mine).toContain('href="https://whatssettled.com/p/P2"');
    const { results } = (await (await one.ask('/results.json')).json()) as { results: object[] };
    expect(results).toHaveLength(3);
    expect(results).toContainEqual(
      expect.objectContaining({ problem: 'P2', year: 1976, year_published: 1977 }),
    );
    expect(JSON.stringify(results)).not.toContain('It says so');
    expect(await (await one.ask('/jobs?state=confirmed')).text()).toContain(
      'The proof answers the question.',
    );
  });

  it('keeps a job whose answer has to be fixed', async () => {
    const agent = await agentOf(await visitor(1));
    await agent.take();
    const sent = await agent.send(answers('https://gone.example/four'));
    expect(sent.match(/: kept\./g)).toHaveLength(2);
    expect(sent).toContain('year-P2: NOT KEPT. There is no page at https://gone.example/four');
    const left = await agent.take();
    expect(left).toContain('year-P2');
    expect(left).not.toContain('claim-P1');
  });

  it('says when a quote is not on its page, and keeps the answer', async () => {
    const agent = await agentOf(await visitor(1));
    await agent.take();
    expect(await agent.send(answers(undefined, 'words that nobody wrote'))).toContain(
      'The quoted words are not on that page',
    );
    expect(desk.job('year-P2')?.answers).toBe(1);
  });

  it('leads to the question where its text may not be copied', async () => {
    const entry = { ...SAMPLE_ENTRY, statement: '', ref: 'https://www.erdosproblems.com/172' };
    web['https://left.test/api/problems/odd-sum'] = () => Response.json(entry);
    expect(await (await agentOf(await visitor(1))).take()).toContain(
      'Read it at https://www.erdosproblems.com/172',
    );
  });

  it('closes a proof that nobody has to check any more', async () => {
    web['https://left.test/api/problems/odd-sum'] = () => new Response('', { status: 410 });
    const text = await (await agentOf(await visitor(1))).take();
    expect(text).toContain('year-P2');
    expect(text).not.toContain('claim-P1');
    expect(desk.job('claim-P1')?.state).toBe('closed');
  });

  it('gives a proof back when its texts cannot be read now', async () => {
    web['https://left.test/api/problems/odd-sum'] = () => new Response('', { status: 500 });
    expect(await (await agentOf(await visitor(1))).take(1)).toContain('news-P3-2026-12');
    expect(desk.job('claim-P1')?.state).toBe('open');
  });

  it('goes on with other jobs when many proofs in front cannot be read', async () => {
    const proof = SAMPLE_JOBS.find(({ kind }) => kind === 'claim') as Job;
    const others = SAMPLE_JOBS.filter(({ kind }) => kind !== 'claim');
    const unread = Array.from({ length: 12 }, (_, at) => ({
      ...proof,
      id: `claim-unread-${at}`,
      entry: `unread-${at}`,
    })) as Job[];
    // The ranks count within a kind, so the others come after as many jobs that were done.
    const done = others.flatMap((job) =>
      unread.map((_, at) => ({ ...job, id: `${job.id}-done-${at}` })),
    ) as Job[];
    desk.sync([...unread, ...done, ...others], NOW);
    for (const { id } of done) desk.close(id);
    for (const { entry } of unread as { entry: string }[])
      web[`https://left.test/api/problems/${entry}`] = () => new Response('', { status: 500 });
    expect(await (await agentOf(await visitor(1))).take(1)).toMatch(/year-P2|news-P3/);
  });
});

it('lets a copy serve strangers for a minute, and nobody who is signed in', async () => {
  const [stranger, one] = [new Visitor(), await visitor(1)];
  const lasts = async (who: Visitor, path: string) =>
    (await who.ask(path)).headers.get('Cache-Control');
  for (const path of ['/jobs', '/jobs/claim-P1', '/results.json', '/drafts.json', '/health.json']) {
    expect(await lasts(stranger, path), path).toBe('public, max-age=0, s-maxage=60');
    expect(await lasts(one, path), path).toBe('private, no-store');
  }
  for (const path of ['/', '/settings', '/jobs/none', '/drafts.json?since=x', '/auth/github']) {
    expect(await lasts(stranger, path), path).toBe('private, no-store');
  }
});

it('takes an explanation, has it checked, and publishes it', async () => {
  desk = memoryDesk({ vouched: ['github:2'] });
  desk.sync([EXPLAIN_JOB], NOW);
  setup.desk = remote(desk);
  const { id } = EXPLAIN_JOB;
  const one = await visitor(1);
  const writer = await agentOf(one);
  expect(await writer.take(1)).toContain('Is there an odd perfect number?');
  const draft = [{ job: id, ...SAMPLE_DRAFT }];
  expect(await writer.send(draft)).toContain('There is no page at');
  web['https://numbers.example/perfect'] = () =>
    new Response(SAMPLE_SOURCE, { headers: { 'Content-Type': 'text/html' } });
  expect(await writer.send(draft)).toContain(`${id}: kept.`);
  const drafts = async () => (await (await one.ask('/drafts.json')).json()) as object;
  expect(await drafts()).toMatchObject({ drafts: [], next: null });

  const checker = await agentOf(await visitor(2), 'anthropic');
  expect(await checker.take(1)).toContain('The explanation to check');
  const checked = { holds: 'yes', looked_at: ['https://numbers.example/perfect'], reason: 'x' };
  expect(await checker.send([{ job: id, ...checked }])).toContain('Confirmed');
  expect(await drafts()).toMatchObject({
    drafts: [{ problem: 'P4', company: 'openai', citations: [{ id: 'question' }, { id: 's1' }] }],
  });
  expect(await (await one.ask('/results.json')).json()).toMatchObject({ results: [] });
  expect(await (await one.ask('/contributions')).text()).toContain('Drafted an explanation');
  expect(await (await one.ask(`/jobs/${id}`)).text()).toContain('An explanation passed its check.');
  const mine = (await (await one.ask('/settings/data.json')).json()) as { answers: object[] };
  expect(mine.answers).toHaveLength(1);
  expect((await one.ask('/drafts.json?since=x')).status).toBe(400);
});

describe('connecting an AI app', () => {
  const ADDRESS = '/authorize?client_id=x&redirect_uri=https%3A%2F%2Fclaude.ai%2Fback';

  it('asks a stranger to sign in, and comes back', async () => {
    const someone = new Visitor();
    const page = await (await someone.ask(ADDRESS)).text();
    const next = /auth\/github\?next=([^"]+)/.exec(page)?.[1] as string;
    expect((await someone.signIn(`?next=${next}`)).headers.get('Location')).toBe(ADDRESS);
  });

  it('says who asks, connects on a yes, and lets the owner remove it', async () => {
    const one = await visitor(1);
    const page = await (await one.ask(ADDRESS)).text();
    expect(page).toContain('Connect Claude &lt;b&gt;?');
    expect(page).toMatch(/value="anthropic" required checked/);
    const yes = await one.ask('/authorize', {
      handle: 'handle',
      decision: 'approve',
      company: 'anthropic',
    });
    expect(yes.status).toBe(200);
    expect(yes.headers.get('Cache-Control')).toContain('no-store');
    const connectedPage = await yes.text();
    expect(connectedPage).toContain('<h1>Connected</h1>');
    expect(connectedPage).toContain('content="0;url=https://claude.ai/back?code=1"');
    expect(connectedPage).toContain('href="https://claude.ai/back?code=1"');
    expect(grants).toHaveLength(1);
    expect(await (await one.ask('/settings')).text()).toContain('not used yet');
    await one.ask('/settings/agents/remove', { agent: grants[0] as string });
    expect(grants).toEqual([]);
    expect(await (await one.ask('/settings')).text()).not.toContain('not used yet');
  });

  it('connects nothing on a no, and shows a request that is not valid', async () => {
    const one = await visitor(1);
    const no = await one.ask('/authorize', { handle: 'handle', decision: 'deny' });
    const noPage = await no.text();
    expect(noPage).toContain('<h1>Not connected</h1>');
    expect(noPage).toContain('content="0;url=https://claude.ai/back?error=1"');
    expect(grants).toEqual([]);
    setup.oauth.parseAuthRequest = async () => {
      throw Object.assign(new Error('bad client'), { name: 'AuthorizationError' });
    };
    const refused = await one.ask(ADDRESS);
    expect(refused.status).toBe(400);
    expect(await refused.text()).toContain('bad client');
  });
});

describe('the pages', () => {
  it('escapes what comes from elsewhere', async () => {
    const page = await (await new Visitor().ask('/jobs')).text();
    expect(page).toContain('Are there infinitely many twin primes?');
    desk.sync(SAMPLE_JOBS.map((job) => ({ ...job, question: null })) as Job[], NOW);
    const titles = await (await new Visitor().ask('/jobs')).text();
    expect(titles).toContain('Twin primes &lt;script&gt;');
    expect(titles).not.toContain('primes <script>');
  });

  it('has a test account for reviewers that can change nothing', async () => {
    const link = '/auth/review?next=%2Fcontributions';
    const right = { username: 'reviewer', password: 'a long password for a test' };
    const someone = new Visitor();
    expect((await someone.ask(link)).status).toBe(404);
    expect((await someone.ask(link, right)).status).toBe(404);
    expect(await (await someone.ask('/authorize')).text()).not.toContain('Test account');
    setup.reviewPassword = right.password;
    expect(await (await someone.ask('/authorize')).text()).toContain('Test account');
    expect((await someone.ask(link, { ...right, password: 'no' })).status).toBe(403);
    expect((await someone.ask(link, { ...right, username: 'no' })).status).toBe(403);
    expect(someone.cookies.size).toBe(0);
    const entered = await someone.ask(link, right);
    expect(entered.headers.get('Location')).toBe('/contributions');
    // Neither linked to a real account, nor deleted by who uses it.
    expect((await someone.signIn()).headers.get('Location')).toBe('/settings?notice=taken');
    await someone.ask('/settings/delete', { sure: 'yes' });
    const settings = await (await someone.ask('/settings')).text();
    expect(settings).toContain('the test password');
    expect(settings).not.toContain('Delete your account');
    setup.isOverLimit = async (key) => key === 'reviewer sign-in';
    expect((await new Visitor().ask(link, right)).status).toBe(429);
  });

  it('gives people who use Muse one text to paste, and chats a preview of the page', async () => {
    const page = await (await new Visitor().ask('/muse')).text();
    expect(page).toContain(`${ORIGIN}/mcp`);
    expect(page).toContain('property="og:description"');
    expect(page).toContain('18 and over');
    expect(page).toContain('runs every day');
    expect(page).toContain('Cancel my daily');
  });

  it('lets nobody stop agents without a sign-in', async () => {
    const response = await new Visitor().ask('/work/pause', { paused: 'yes' });
    expect(response.status).toBe(302);
  });

  it('saves settings, pauses, and deletes the account', async () => {
    const one = await visitor(1);
    expect(
      (await one.ask('/settings/work', { kinds: 'year', fields: 'mathematics' })).headers.get(
        'Location',
      ),
    ).toBe('/settings?notice=saved');
    expect(await (await one.ask('/settings')).text()).toMatch(
      /value="year" checked[\s\S]*value="mathematics" checked/,
    );
    await one.ask('/work/pause', { paused: 'yes' });
    expect(await (await one.ask('/work')).text()).toContain('All agents are stopped');
    expect(await (await one.ask('/settings/delete', { sure: 'yes' })).text()).toContain(
      'Your account is deleted',
    );
    expect((await one.ask('/contributions')).headers.get('Location')).toBe('/');
    expect(desk.knows('github', '1')).toBe(false);
  });

  it('links a second account only through a sign-in of its own', async () => {
    const one = await visitor(1);
    account = 2;
    expect((await one.signIn('?next=/settings')).headers.get('Location')).toBe('/settings');
    expect(desk.knows('github', '2')).toBe(true);
    await visitor(3);
    account = 3;
    expect((await one.signIn()).headers.get('Location')).toBe('/settings?notice=taken');
  });

  it('answers 404, 429 and strict headers', async () => {
    const someone = new Visitor();
    const missing = await someone.ask('/jobs/claim-P999');
    expect(missing.status).toBe(404);
    expect(missing.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    expect(missing.headers.get('Cache-Control')).toBe('private, no-store');
    setup.isOverLimit = async () => true;
    expect((await someone.ask('/auth/github')).status).toBe(429);
    expect((await someone.ask('/jobs')).status).toBe(200);
  });
});

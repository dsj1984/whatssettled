import { ACCESS, type FakeAccess, fakeAccess } from '@whatssettled/access/testing';
import type { Job } from '@whatssettled/core/jobs';
import {
  JOBS,
  type JobSettings,
  type JobsOverview,
  SETTINGS,
  USERS,
  type Volunteer,
  workPath,
} from '@whatssettled/core/volunteers';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { createAdmin } from './admin.ts';
import { DEFAULTS } from './desk/settings.ts';
import { memoryDesk, remote } from './desk/testing.ts';

const NOW = Date.UTC(2026, 11, 29);
const desk = memoryDesk();
const admin = createAdmin(() => remote(desk));
let access: FakeAccess;
const get = (path: string, token?: string, env: object = ACCESS) =>
  admin.request(path, { headers: token ? { 'Cf-Access-Jwt-Assertion': token } : {} }, env);

const join = (account: string) =>
  desk.signIn({
    provider: 'github',
    account,
    current: null,
    token_hash: account,
    expires_at: NOW + 1,
    now: NOW,
  }).user;
const job: Job = {
  id: 'claim-P1',
  kind: 'claim',
  problem: 'P1',
  title: 'A question',
  question: null,
  fields: ['mathematics'],
  entry: 'e-1',
};

const worker = join('20933070');
const idle = join('2');
desk.sync([job], NOW);
desk.take({ user: worker, company: 'openai', kinds: ['claim'], count: 1, agent: null, now: NOW });
desk.answer({
  user: worker,
  job: job.id,
  model: 'GPT-6',
  answer: { verdict: 'full', reason: 'Secret words' },
  quote: 'none',
  now: NOW,
});

beforeAll(async () => {
  access = await fakeAccess();
  vi.stubGlobal('fetch', access.fetch);
  return () => vi.unstubAllGlobals();
});
afterEach(() => vi.restoreAllMocks());

it('tells whom Access let in who volunteers, and counts their work', async () => {
  const response = await get(USERS, access.good);
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  const people = (await response.json()) as Volunteer[];
  expect(people.find(({ id }) => id === worker)).toEqual({
    id: worker,
    accounts: ['github:20933070'],
    name: 'dsj1984',
    joined_at: NOW,
    paused: false,
    trusted: true,
    agents: [],
    results: 1,
    work: [
      { kind: 'claim', company: 'openai', outcome: 'waiting', test: null, n: 1, last_at: NOW },
    ],
  });
  expect(people.find(({ id }) => id === idle)).toMatchObject({ name: null, results: 0, work: [] });
});

it('lists the work of one person', async () => {
  expect(await (await get(workPath(worker, 1), access.good)).json()).toEqual([
    {
      problem: 'P1',
      title: 'A question',
      kind: 'claim',
      is_review: false,
      company: 'openai',
      model: 'GPT-6',
      outcome: 'waiting',
      test: null,
      sent_at: NOW,
    },
  ]);
  expect(await (await get(workPath(worker, 2), access.good)).json()).toEqual([]);
  expect((await get(`/admin/users/${worker}.json?page=x`, access.good)).status).toBe(404);
});

it('gives an overview of the jobs', async () => {
  const overview = (await (await get(JOBS, access.good)).json()) as JobsOverview;
  expect(overview.kinds[0]).toMatchObject({
    kind: 'claim',
    left: 1,
    waits: { first: 0, ai: 0, person: 1 },
  });
});

it('saves the settings, but only from its own page', async () => {
  const put = (body: unknown, origin?: string, token?: string) =>
    admin.request(
      SETTINGS,
      {
        method: 'PUT',
        headers: {
          ...(origin && { Origin: origin }),
          ...(token && { 'Cf-Access-Jwt-Assertion': token }),
        },
        body: JSON.stringify(body),
      },
      ACCESS,
    );
  const settings: JobSettings = { off: ['year'], order: { news: 'first' }, withheld: {} };
  expect((await put(settings, 'https://evil.example', access.good)).status).toBe(404);
  expect((await put(settings, undefined, access.good)).status).toBe(404);
  expect((await put(settings, 'http://localhost')).status).toBe(404);
  expect((await put({ ...settings, off: ['x'] }, 'http://localhost', access.good)).status).toBe(
    400,
  );
  expect(desk.settings()).toEqual(DEFAULTS);
  expect((await put(settings, 'http://localhost', access.good)).status).toBe(200);
  expect(desk.settings()).toEqual(settings);
});

it('has nothing for anybody else, or without the settings', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  for (const path of [USERS, JOBS, workPath(worker, 1)]) {
    for (const [name, token] of Object.entries(access.bad)) {
      expect((await get(path, token)).status, `${name}: ${path}`).toBe(404);
    }
    expect((await get(path, access.good, {})).status).toBe(404);
  }
});

it('leaves out who deleted their account', async () => {
  desk.deleteUser(worker, Date.now());
  const people = (await (await get(USERS, access.good)).json()) as Volunteer[];
  expect(people.map(({ id }) => id)).toEqual([idle]);
});

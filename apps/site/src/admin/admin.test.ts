import { gunzipSync } from 'node:zlib';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { activeProblems } from '../lib/lists.ts';
import { pageHealth, stateOf } from '../lib/page-health.ts';
import { pageOf, states } from '../lib/testing.ts';
import { buildHealth } from './build.ts';
import {
  addedByDay,
  HEALTH_COLUMNS,
  HEALTH_META,
  HEALTH_TODAY,
  type HealthDay,
  type HealthMeta,
  HISTORY,
  reader,
  toDay,
  unpackHealth,
  withDay,
} from './files.ts';
import { admin } from './serve.ts';

const files = buildHealth(states, '/data/catalog/x/');
const problems = activeProblems(states);
const json = <T>(path: string) => JSON.parse(String(files.get(path))) as T;

it('records every page in the order of the catalog, and reads back what it wrote', () => {
  const meta = json<HealthMeta>(HEALTH_META);
  expect(meta).toMatchObject({ catalog: '/data/catalog/x/', total: problems.length });
  const packed = gunzipSync(files.get(HEALTH_COLUMNS) as Uint8Array);
  const columns = unpackHealth(new Uint8Array(packed).buffer, meta.total);
  const read = reader(columns);
  problems.forEach((problem, row) => {
    const health = pageHealth(states, problem, pageOf(problem.id));
    const { type, has, isHeld, isOutdated } = health;
    expect(read(row)).toEqual({ type, has, isHeld, isOutdated, state: stateOf(health) });
    expect(columns.updated[row]).toBe(toDay(health.updated));
    expect(columns.added[row]).toBe(toDay(problem.created_at));
    expect(meta.sources[(columns.source[row] ?? 0) - 1]?.id ?? null).toBe(health.source);
  });
});

it('counts the problems added on each day, also on days that brought none', () => {
  const columns = { added: new Uint16Array([12, 10, 12, 13]), field: new Uint8Array([1, 1, 2, 2]) };
  expect(addedByDay(columns, 14)).toEqual([
    { day: 10, added: 1, total: 1 },
    { day: 11, added: 0, total: 1 },
    { day: 12, added: 2, total: 3 },
    { day: 13, added: 1, total: 4 },
    { day: 14, added: 0, total: 4 },
  ]);
  expect(addedByDay(columns, 13, 2)).toEqual([
    { day: 12, added: 1, total: 1 },
    { day: 13, added: 1, total: 2 },
  ]);
  expect(addedByDay(columns, 13, 3)).toEqual([]);
});

it('counts every page once in the line for the history', () => {
  const { tallies } = json<HealthDay>(HEALTH_TODAY);
  const all = Object.values(tallies);
  expect(all.reduce((n, { pages }) => n + pages, 0)).toBe(problems.length);
  for (const { pages, complete, partial, bare } of all) {
    expect(complete + partial + bare).toBe(pages);
  }
});

it('keeps one line for each day, the last one, oldest first', () => {
  const { tallies } = json<HealthDay>(HEALTH_TODAY);
  const line = (date: string, pages = 0): HealthDay => ({
    date,
    tallies: { ...tallies, question: { ...tallies.question, pages } },
  });
  const days = withDay([line('2026-12-28', 1), line('2026-12-30')], line('2026-12-28', 2));
  expect(days.map(({ date }) => date)).toEqual(['2026-12-28', '2026-12-30']);
  expect(days[0]?.tallies.question.pages).toBe(2);
});

// The guard, with a key pair of our own in the place of Cloudflare's.
const TEAM = 'https://team.example';
const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
let ours: CryptoKeyPair;
let theirs: CryptoKeyPair;

const encode = (value: object | ArrayBuffer) =>
  (value instanceof ArrayBuffer ? Buffer.from(value) : Buffer.from(JSON.stringify(value))).toString(
    'base64url',
  );
async function tokenOf(claims: object = {}, { privateKey } = ours): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload = { iss: TEAM, aud: ['tag'], iat: now - 10, exp: now + 600, ...claims };
  const text = `${encode({ alg: 'RS256', kid: 'k', typ: 'JWT' })}.${encode(payload)}`;
  const signature = await crypto.subtle.sign(algorithm, privateKey, new TextEncoder().encode(text));
  return `${text}.${encode(signature)}`;
}

const store = {
  ASSETS: {
    fetch: async (input: RequestInfo | URL) => {
      const { pathname } = new URL(input instanceof Request ? input.url : String(input));
      const file = pathname === '/admin' ? 'The page' : files.get(pathname);
      if (file === undefined) return new Response(null, { status: 404 });
      return new Response(typeof file === 'string' ? file : Buffer.from(file));
    },
  },
};
const env = { ...store, ACCESS_TEAM: TEAM, ACCESS_AUDIENCE: 'tag' };
const get = (path: string, token?: string, bindings: object = env) =>
  admin.request(path, { headers: token ? { 'Cf-Access-Jwt-Assertion': token } : {} }, bindings);

beforeAll(async () => {
  const make = () =>
    crypto.subtle.generateKey(
      { ...algorithm, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
      true,
      ['sign', 'verify'],
    ) as Promise<CryptoKeyPair>;
  [ours, theirs] = await Promise.all([make(), make()]);
  const key = await crypto.subtle.exportKey('jwk', ours.publicKey);
  vi.stubGlobal('fetch', async (url: string) => {
    expect(url).toBe(`${TEAM}/cdn-cgi/access/certs`);
    return Response.json({ keys: [{ ...key, kid: 'k', alg: 'RS256', use: 'sig' }] });
  });
  return () => vi.unstubAllGlobals();
});
afterEach(() => vi.restoreAllMocks());

it('shows the page and the record to whom Access let in, and lets nothing keep them', async () => {
  const token = await tokenOf();
  for (const path of ['/admin', HEALTH_META, HEALTH_COLUMNS, HISTORY]) {
    const response = await get(path, token);
    expect(response.status, path).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(response.headers.get('X-Robots-Tag')).toBe('noindex');
  }
  expect((await get('/admin/other', token)).status).toBe(404);
});

it('has nothing for anybody else', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const past = Math.floor(Date.now() / 1000) - 60;
  const tokens = {
    none: undefined,
    nonsense: 'a.b.c',
    'signed by another key': await tokenOf({}, theirs),
    'for another application': await tokenOf({ aud: ['other'] }),
    'from another team': await tokenOf({ iss: 'https://other.example' }),
    expired: await tokenOf({ exp: past }),
  };
  for (const [name, token] of Object.entries(tokens)) {
    for (const path of ['/admin', '/admin/', HEALTH_META, HISTORY]) {
      expect((await get(path, token)).status, `${name}: ${path}`).toBe(404);
    }
  }
});

it('is closed where the settings are missing, such as in a preview', async () => {
  const token = await tokenOf();
  expect((await get('/admin', token, store)).status).toBe(404);
  expect((await get('/admin', token, { ...env, ACCESS_AUDIENCE: '' })).status).toBe(404);
});

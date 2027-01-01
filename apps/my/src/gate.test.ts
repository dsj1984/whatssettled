import { expect, it, vi } from 'vitest';
import { type Gate, throughGate } from './gate.ts';

const HOME = 'https://my.example.com';

function gateOf(over: (limit: string, key: string) => boolean = () => false) {
  const copies = new Map<string, Response>();
  const gate: Gate = {
    isOverLimit: async (limit, key) => over(limit, key),
    cache: {
      match: async (url) => copies.get(String(url))?.clone(),
      put: async (url, response) => void copies.set(String(url), response),
    },
    waitUntil: () => {},
  };
  return gate;
}
const page = (headers: Record<string, string>, status = 200) =>
  vi.fn(async () => new Response('page', { status, headers }));
const ask = (path: string, headers: Record<string, string> = {}, method = 'GET') =>
  new Request(HOME + path, { method, headers: { 'CF-Connecting-IP': '192.0.2.1', ...headers } });
const PUBLIC = { 'Cache-Control': 'public, max-age=0, s-maxage=60' };

it('keeps a public page, and asks for it once', async () => {
  const gate = gateOf();
  const answer = page(PUBLIC);
  for (let n = 0; n < 3; n++) {
    expect(await (await throughGate(ask('/jobs'), gate, answer)).text()).toBe('page');
  }
  expect(answer).toHaveBeenCalledTimes(1);
  await throughGate(ask('/jobs?page=2'), gate, answer);
  expect(answer).toHaveBeenCalledTimes(2);
});

it.each([
  ['a page of one person', { 'Cache-Control': 'private, no-store' }, 200, {}, 'GET'],
  ['a page that sets a cookie', { ...PUBLIC, 'Set-Cookie': 'a=b' }, 200, {}, 'GET'],
  ['a failure', PUBLIC, 500, {}, 'GET'],
  ['what somebody signed in sees', PUBLIC, 200, { Cookie: 'x=y; __Host-session=t' }, 'GET'],
  ['a form', PUBLIC, 200, {}, 'POST'],
] as const)('never keeps %s', async (_, headers, status, asked, method) => {
  const gate = gateOf();
  const answer = page(headers, status);
  await throughGate(ask('/', asked, method), gate, answer);
  await throughGate(ask('/', asked, method), gate, answer);
  expect(answer).toHaveBeenCalledTimes(2);
});

it('stops an address that asks too often, before anything else is asked', async () => {
  const gate = gateOf((limit, key) => limit === 'read' && key === '192.0.2.1');
  const answer = page(PUBLIC);
  const stopped = await throughGate(ask('/jobs'), gate, answer);
  expect(stopped.status).toBe(429);
  expect(stopped.headers.get('Retry-After')).toBe('60');
  expect(answer).not.toHaveBeenCalled();
  // Apps register by a limit of their own, and agents are counted by person.
  expect((await throughGate(ask('/oauth/register', {}, 'POST'), gate, answer)).status).toBe(200);
  expect((await throughGate(ask('/mcp', {}, 'POST'), gate, answer)).status).toBe(200);
});

it('stops a flood of new apps', async () => {
  const gate = gateOf((limit) => limit === 'register');
  const reply = await throughGate(ask('/oauth/register', {}, 'POST'), gate, page({}));
  expect(reply.status).toBe(429);
});

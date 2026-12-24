import { expect, it } from 'vitest';
import { type Check, failure, staleness } from './smoke.ts';

const check: Check = { path: '/', status: 200, type: 'text/html', contains: 'hello' };
const answer = (body: string, status = 200, type = 'text/html; charset=utf-8') =>
  failure('https://example.org', check, async () => {
    return new Response(body, { status, headers: { 'Content-Type': type } });
  });

it('passes only when status, type and content all match', async () => {
  expect(await answer('hello')).toBeNull();
  expect(await answer('hello', 500)).toContain('status 500');
  expect(await answer('hello', 200, 'text/plain')).toContain('content type text/plain');
  expect(await answer('bye')).toContain('does not contain hello');
});

it('reports a site that cannot be reached', async () => {
  const result = await failure('https://example.org', check, () =>
    Promise.reject(new Error('connection refused')),
  );
  expect(result).toBe('/: connection refused');
});

it('keeps copies of the site out of search results, and the site itself in them', async () => {
  const ask = (headers: Record<string, string>, hidden = true) =>
    failure('https://example.org', { ...check, hidden }, async () => {
      return new Response('hello', { headers: { 'Content-Type': 'text/html', ...headers } });
    });
  expect(await ask({ 'X-Robots-Tag': 'noindex' })).toBeNull();
  expect(await ask({})).toBe('/: search engines are allowed');
  expect(await ask({}, false)).toBeNull();
  expect(await ask({ 'X-Robots-Tag': 'noindex' }, false)).toContain('told to stay away');
});

it('reports data that is more than 36 hours old, or has no date', () => {
  const now = new Date('2026-12-25T12:00:00Z');
  expect(staleness('2026-12-24T01:00:00Z', now)).toBeNull();
  expect(staleness('2026-12-23T23:00:00Z', now)).toContain('more than 36 hours ago');
  expect(staleness('an unknown date', now)).toContain('an unknown date');
});

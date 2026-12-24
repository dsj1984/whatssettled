import { expect, it } from 'vitest';
import { type Check, failure } from './smoke.ts';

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

it('insists on noindex where a copy of the site must stay out of search results', async () => {
  const ask = (headers: Record<string, string>) =>
    failure('https://example.org', { ...check, hidden: true }, async () => {
      return new Response('hello', { headers: { 'Content-Type': 'text/html', ...headers } });
    });
  expect(await ask({ 'X-Robots-Tag': 'noindex' })).toBeNull();
  expect(await ask({})).toBe('/: search engines are allowed');
});

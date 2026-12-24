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

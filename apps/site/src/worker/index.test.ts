import { describe, expect, it } from 'vitest';
import app from './index.ts';

const files: Record<string, () => Response> = {
  '/data/api/meta.json': () => Response.json({ build: 'b' }),
  '/404': () => new Response('<h1>Page not found</h1>'),
  '/data/problem-paths.json': () =>
    Response.json({ P7: '/p/P7-a-new-slug', P9: '/p/P7-a-new-slug#from-P9' }),
};
const env = {
  ASSETS: {
    fetch: async (input: RequestInfo | URL) =>
      files[new URL(String(input)).pathname]?.() ?? new Response(null, { status: 404 }),
  },
};
const get = (path: string) => app.request(`https://example.org${path}`, {}, env);

describe('short and old problem addresses', () => {
  it.each([
    ['/p/P7', '/p/P7-a-new-slug'],
    ['/p/p7', '/p/P7-a-new-slug'],
    ['/p/P7-an-old-slug', '/p/P7-a-new-slug'],
    ['/p/P9-merged-into-P7', '/p/P7-a-new-slug#from-P9'],
    ['/p/P9?view=expert', '/p/P7-a-new-slug?view=expert#from-P9'],
    ['/p/P7?view=expert', '/p/P7-a-new-slug?view=expert'],
  ])('sends %s to %s', async (from, to) => {
    const response = await get(from);
    expect(response.status).toBe(301);
    expect(response.headers.get('Location')).toBe(to);
  });

  it.each(['/p/P8', '/p/P70', '/p/constructor', '/p/P7-a-new-slug', '/nowhere'])(
    'answers %s with the not-found page',
    async (path) => {
      const response = await get(path);
      expect(response.status).toBe(404);
      expect(await response.text()).toContain('Page not found');
    },
  );
});

it('answers unknown API paths with problem details that any site can read', async () => {
  const response = await get('/api/v1/nothing');
  expect(response.status).toBe(404);
  expect(response.headers.get('Content-Type')).toBe('application/problem+json');
  expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
  expect(await response.json()).toMatchObject({ status: 404 });
});

import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { must } from '../lib/dataset.ts';
import { siteInfo } from '../lib/site-info.ts';
import { states } from '../lib/testing.ts';
import { buildPageFiles, problemView } from '../problem-pages/build.ts';
import type { RenderProblem } from '../problem-pages/render.ts';
import { createWorker } from './worker.ts';

const headers = readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8');
const files = new Map<string, string | Uint8Array>([
  ...buildPageFiles(states, 'code', headers),
  ['/404', '<h1>Page not found</h1>'],
]);
const read = vi.fn();
const env = {
  ASSETS: {
    fetch: async (input: RequestInfo | URL) => {
      const { pathname } = new URL(String(input));
      read(pathname);
      const file = files.get(pathname);
      if (file === undefined) return new Response(null, { status: 404 });
      return new Response(typeof file === 'string' ? file : Buffer.from(file));
    },
  },
};
const render = vi.fn<RenderProblem>(async (_, { view }) => new Response(`Page ${view.page.id}`));
const app = createWorker(render);
const get = (path: string, init: RequestInit = {}, host = 'example.org') =>
  app.request(`https://${host}${path}`, init, env);
const pathOf = (id: string) => problemView(states, must(states.problems, id)).page.path;

beforeEach(() => {
  read.mockClear();
  render.mockClear();
});

describe('problem pages without a file', () => {
  it('are rendered from the stored data', async () => {
    const response = await get(pathOf('P903'));
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('Page P903');
    // Nothing may be lost on the way through JSON.
    expect(render.mock.calls[0]?.[1]).toEqual({
      view: problemView(states, must(states.problems, 'P903')),
      info: siteInfo(states),
    });
  });

  it('have the headers that files have', async () => {
    const response = await get(pathOf('P903'));
    expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=0, must-revalidate');
    const block = headers.split('\n/*\n')[1]?.split('\n\n')[0]?.split('\n') ?? [];
    expect(block.length).toBeGreaterThan(3);
    for (const line of block) {
      const [name = '', ...value] = line.trim().split(': ');
      expect(response.headers.get(name), name).toBe(value.join(': '));
    }
  });

  it('are hidden from search engines on the second address only', async () => {
    const path = pathOf('P903');
    expect((await get(path)).headers.has('X-Robots-Tag')).toBe(false);
    const copy = await get(path, {}, 'whatssettled.someone.workers.dev');
    expect(copy.headers.get('X-Robots-Tag')).toBe('noindex');
  });

  it('are not sent again while the data is the same', async () => {
    const path = pathOf('P903');
    const etag = (await get(path)).headers.get('ETag') ?? '';
    render.mockClear();
    const again = await get(path, { headers: { 'If-None-Match': etag } });
    expect(again.status).toBe(304);
    expect(render).not.toHaveBeenCalled();
  });

  it('fail as a whole when they cannot be rendered', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    render.mockResolvedValueOnce(new Response('half a page', { status: 500 }));
    expect((await get(pathOf('P903'))).status).toBe(500);
    log.mockRestore();
  });

  it('are kept at the edge until the next build', async () => {
    const kept = new Map<string, Response>();
    vi.stubGlobal('caches', {
      default: {
        match: async (key: string) => kept.get(key)?.clone(),
        put: async (key: string, response: Response) => void kept.set(key, response),
      },
    });
    const waiting: Promise<unknown>[] = [];
    const context = {
      waitUntil: (promise: Promise<unknown>) => void waiting.push(promise),
      passThroughOnException: () => {},
      props: {},
    };
    const url = `https://example.org${pathOf('P903')}`;
    try {
      const ask = async (query = '') => (await app.request(url + query, {}, env, context)).text();
      expect(await ask()).toBe('Page P903');
      await Promise.all(waiting);
      expect(await ask('?view=expert')).toBe('Page P903');
      expect(render).toHaveBeenCalledOnce();
      expect([...kept.keys()]).toEqual([expect.stringMatching(/\?build=[0-9a-f]{16}$/)]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('short and old problem addresses', () => {
  it.each([
    ['/p/P7', () => pathOf('P7')],
    ['/p/p7', () => pathOf('P7')],
    ['/p/P7-an-old-slug', () => pathOf('P7')],
    ['/p/P7-an-old-slug/', () => pathOf('P7')],
    ['/p/P7.html', () => pathOf('P7')],
    ['/p/P904-merged-into-P903', () => `${pathOf('P903')}#from-P904`],
    ['/p/P904?view=expert', () => `${pathOf('P903')}?view=expert#from-P904`],
    ['/p/P7?view=expert', () => `${pathOf('P7')}?view=expert`],
  ])('sends %s to the page', async (from, to) => {
    const response = await get(from);
    expect(response.status).toBe(301);
    expect(response.headers.get('Location')).toBe(to());
  });

  it.each(['/p/P8000', '/p/P70000', '/p/constructor', '/p/P7x', '/p/', '/p', '/nowhere'])(
    'answers %s with the not-found page',
    async (path) => {
      const response = await get(path);
      expect(response.status).toBe(404);
      expect(await response.text()).toContain('Page not found');
    },
  );

  it('reads one file, besides the facts about the build', async () => {
    await get('/p/P7');
    expect(read.mock.calls.flat().filter((path) => !path.endsWith('meta.json'))).toHaveLength(1);
  });
});

it('does not show the page that the Worker renders under its own address', async () => {
  expect((await get('/on-demand/problem')).status).toBe(404);
});

it('answers unknown API paths with problem details that any site can read', async () => {
  const response = await get('/api/v1/nothing');
  expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
});

describe('assets of another version', () => {
  const DOWNLOADS = {
    get: async (key: string) =>
      key === 'assets/Shell.old.css'
        ? { size: 1, httpEtag: '"a"', body: new Blob(['a']).stream() }
        : null,
  };
  const ask = (path: string) =>
    app.request(`https://example.org${path}`, {}, { ...env, DOWNLOADS });

  it('come from the bucket', async () => {
    const response = await ask('/_astro/Shell.old.css');
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/css; charset=utf-8');
    expect(response.headers.get('Cache-Control')).toContain('immutable');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    // Files and Worker answers must agree, or a browser follows the one it saw last.
    const [, hsts] = headers.match(/Strict-Transport-Security: (.+)/) ?? [];
    expect(hsts).toBeTruthy();
    expect(response.headers.get('Strict-Transport-Security')).toBe(hsts);
  });

  it('are missing when no version had them', async () => {
    expect((await ask('/_astro/Shell.never.css')).status).toBe(404);
    expect((await get('/_astro/Shell.old.css')).status).toBe(404);
  });
});

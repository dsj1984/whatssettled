import { type Context, Hono } from 'hono';
import { type Assets, readAsset, readFromPack } from '../packs/read.ts';
import type { RenderProblem } from './render.ts';
import { PAGES_META, type PagesMeta, PROBLEM_PAGES, type StoredPage } from './stored.ts';

export interface PageBindings {
  ASSETS: Assets;
}

const DAY = 86_400;

const metas = new WeakMap<Assets, Promise<PagesMeta>>();
/** It cannot change while this version of the Worker runs, so it is read once. */
function metaOf(assets: Assets): Promise<PagesMeta> {
  let meta = metas.get(assets);
  if (!meta) {
    meta = readAsset(assets, PAGES_META).then((response) => response.json() as Promise<PagesMeta>);
    metas.set(assets, meta);
    // A failed read must not stay.
    meta.catch(() => metas.delete(assets));
  }
  return meta;
}

/** Cloudflare's cache at the location of the reader. There is none in unit tests. */
function edgeCache(): Cache | undefined {
  return (globalThis as { caches?: { default?: Cache } }).caches?.default;
}

type PageContext = Context<{ Bindings: PageBindings }>;

/**
 * Problem pages that are not files, and every other address of a problem:
 * `/p/P7`, an old slug, or a problem that was merged.
 */
export function problemPages(render: RenderProblem) {
  const app = new Hono<{ Bindings: PageBindings }>();

  function redirect(c: PageContext, path: string): Response {
    const target = new URL(path, c.req.url);
    target.search = new URL(c.req.url).search;
    return c.body(null, 301, {
      Location: `${target.pathname}${target.search}${target.hash}`,
      'Cache-Control': 'public, max-age=3600',
    });
  }

  app.get('/p/:page{[^/]+\\/?}', async (c) => {
    const id = /^\/p\/(P[1-9]\d*)(?=[-./]|$)/i.exec(c.req.path)?.[1]?.toUpperCase();
    if (id === undefined) return c.notFound();
    const meta = await metaOf(c.env.ASSETS);

    const { origin, hostname } = new URL(c.req.url);

    const headers = new Headers(meta.headers);
    headers.set('Content-Type', 'text/html; charset=utf-8');
    headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
    headers.set('ETag', `W/"${meta.build}"`);
    // Only the real domain belongs in search results, as in public/_headers.
    if (hostname.endsWith('.workers.dev')) headers.set('X-Robots-Tag', 'noindex');
    // Only a page that this build served has its tag, so there is nothing to look up.
    const known = c.req.header('If-None-Match')?.split(',') ?? [];
    if (known.some((tag) => tag.trim() === headers.get('ETag'))) {
      return new Response(null, { status: 304, headers });
    }

    // The build is in the key, so a page never outlives the data it was made from.
    const key = `${origin}${c.req.path}?build=${meta.build}`;
    const cache = edgeCache();
    const cached = await cache?.match(key);
    if (cached) return new Response(cached.body, { headers });

    const stored = await readFromPack<StoredPage>(c.env.ASSETS, PROBLEM_PAGES, meta.packs, id);
    if (!stored) return c.notFound();
    if ('movedTo' in stored) return redirect(c, stored.movedTo);
    if (stored.view.page.path !== c.req.path) return redirect(c, stored.view.page.path);
    // Without the query, which must not decide what is kept in the cache.
    const request = new Request(`${origin}${c.req.path}`);
    const page = await render(request, { view: stored.view, info: meta.info });
    if (page.status !== 200) throw new Error(`${id} could not be rendered: ${page.status}`);
    // Read to the end, so an error on the way is an error page and not half a page.
    const text = await page.text();
    if (cache) {
      const kept = new Response(text, { headers: { 'Cache-Control': `public, max-age=${DAY}` } });
      c.executionCtx.waitUntil(cache.put(key, kept));
    }
    return new Response(text, { headers });
  });

  return app;
}

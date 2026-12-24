import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';

interface Bindings {
  ASSETS: { fetch: typeof fetch };
}

type PathIndex = Record<string, string>;

const app = new Hono<{ Bindings: Bindings }>();

// Cloudflare applies public/_headers to files, but not to what a Worker returns.
app.use(secureHeaders({ strictTransportSecurity: false, xFrameOptions: 'DENY' }));

app.all('/api/*', (c) =>
  c.json({ type: 'about:blank', title: 'Not found', status: 404 }, 404, {
    'Content-Type': 'application/problem+json',
    'Access-Control-Allow-Origin': '*',
  }),
);

/**
 * `/p/P7`, an old slug, or a problem that was merged. The canonical page is a
 * file, so it never gets here.
 */
app.get('/p/:page', async (c) => {
  const id = /^P[1-9]\d*(?=-|$)/i.exec(c.req.param('page'))?.[0].toUpperCase();
  if (id === undefined) return c.notFound();
  const index = await c.env.ASSETS.fetch(new URL('/data/problem-paths.json', c.req.url));
  if (!index.ok) throw new Error(`The problem index is missing: ${index.status}`);
  const paths = (await index.json()) as PathIndex;
  const path = Object.hasOwn(paths, id) ? paths[id] : undefined;
  // Redirecting a page to itself would loop, if its file were ever missing.
  if (path === undefined || path === c.req.path) return c.notFound();
  const target = new URL(path, c.req.url);
  target.search = new URL(c.req.url).search;
  return c.body(null, 301, {
    Location: `${target.pathname}${target.search}${target.hash}`,
    'Cache-Control': 'public, max-age=3600',
  });
});

app.notFound(async (c) => {
  const page = await c.env.ASSETS.fetch(new URL('/404', c.req.url));
  return new Response(page.body, { status: 404, headers: page.headers });
});

export default app;

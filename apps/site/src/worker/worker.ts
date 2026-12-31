import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { type AdminBindings, admin } from '../admin/serve.ts';
import { type ApiBindings, api } from '../api/app.ts';
import { type DownloadBindings, downloads } from '../api/downloads.ts';
import { mcp } from '../api/mcp.ts';
import { filledLists } from '../filled-lists/serve.ts';
import type { RenderProblem } from '../problem-pages/render.ts';
import { type PageBindings, problemPages } from '../problem-pages/serve.ts';
import { oldAssets } from './old-assets.ts';

type Bindings = AdminBindings & ApiBindings & DownloadBindings & PageBindings;

/** Answers every request that matches no file, and `/browse`. `main.ts` gives it the renderer that Astro built. */
export function createWorker(render: RenderProblem) {
  const app = new Hono<{ Bindings: Bindings }>();

  // Cloudflare applies public/_headers to files, but not to what a Worker returns.
  // Pages take the same headers from the file itself, in problem-pages/serve.ts.
  const options = { strictTransportSecurity: 'max-age=86400', xFrameOptions: 'DENY' };
  const secure = secureHeaders(options);
  // Any site may read the answers, and browsers show a badge elsewhere only with this.
  app.use('/api/*', secureHeaders({ ...options, crossOriginResourcePolicy: 'cross-origin' }));
  app.use('/downloads/*', secure);
  app.use('/_astro/*', secure);
  app.use('/mcp', secure);
  app.use('/admin/*', secure);

  app.route('/', admin);
  app.route('/', api);
  app.route('/', mcp);
  app.route('/', downloads);
  app.route('/', oldAssets);
  app.route('/', filledLists);
  app.route('/', problemPages(render));

  app.notFound(async (c) => {
    const page = await c.env.ASSETS.fetch(new URL('/404', c.req.url));
    return new Response(page.body, { status: 404, headers: page.headers });
  });

  return app;
}

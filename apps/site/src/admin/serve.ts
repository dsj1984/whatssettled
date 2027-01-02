import { type AccessBindings, signedIn } from '@whatssettled/access';
import { JOBS, SETTINGS, USERS } from '@whatssettled/core/volunteers';
import { Hono } from 'hono';
import type { DownloadBindings } from '../api/downloads.ts';
import type { Assets } from '../packs/read.ts';
import { HISTORY, HISTORY_KEY } from './files.ts';

export interface AdminBindings extends AccessBindings, DownloadBindings {
  ASSETS: Assets;
  /** The entrypoint `Admin` of apps/my. Previews have none. */
  VOLUNTEERS?: { fetch: (request: Request) => Promise<Response> };
}

type Env = { Bindings: AdminBindings };

export const admin = new Hono<Env>();
admin.use('/admin', signedIn);
admin.use('/admin/*', signedIn);

admin.get(HISTORY, async (c) => {
  const none = new Headers();
  const stored = await c.env.DOWNLOADS?.get(HISTORY_KEY, { onlyIf: none, range: none });
  if (!stored?.body) return c.json([]);
  return c.body(stored.body, 200, { 'Content-Type': 'application/json; charset=utf-8' });
});

// Volunteers' accounts stay in their own Worker, which checks the sign-in again.
for (const path of [USERS, JOBS, '/admin/users/*']) {
  admin.get(path, async (c) => {
    const answer = await c.env.VOLUNTEERS?.fetch(c.req.raw);
    return answer?.ok ? new Response(answer.body, answer) : c.notFound();
  });
}

admin.put(SETTINGS, async (c) => {
  const answer = await c.env.VOLUNTEERS?.fetch(c.req.raw);
  return answer ? new Response(answer.body, answer) : c.notFound();
});

// The files of the build. A response from there cannot be changed, so it is copied.
admin.get('/admin/*', async (c) => {
  const file = await c.env.ASSETS.fetch(c.req.raw);
  return file.status === 404 ? c.notFound() : new Response(file.body, file);
});

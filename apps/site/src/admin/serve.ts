import { Hono, type MiddlewareHandler } from 'hono';
import { verifyWithJwks } from 'hono/jwt';
import type { DownloadBindings } from '../api/downloads.ts';
import type { Assets } from '../packs/read.ts';
import { HISTORY, HISTORY_KEY } from './files.ts';

export interface AdminBindings extends DownloadBindings {
  ASSETS: Assets;
  /** Such as `https://name.cloudflareaccess.com`. Empty or missing closes /admin. */
  ACCESS_TEAM?: string;
  /** The audience tag of the Access application, which is not a secret. */
  ACCESS_AUDIENCE?: string;
}

type Env = { Bindings: AdminBindings };

/**
 * Cloudflare Access asks who is there before a request gets here, and signs its answer. It guards
 * one hostname, and the Worker has others, so a request without that signature finds nothing.
 */
const signedIn: MiddlewareHandler<Env> = async (c, next) => {
  const { ACCESS_TEAM: team, ACCESS_AUDIENCE: aud } = c.env;
  const token = c.req.header('Cf-Access-Jwt-Assertion');
  if (!team || !aud || !token) return c.notFound();
  try {
    await verifyWithJwks(token, {
      jwks_uri: `${team}/cdn-cgi/access/certs`,
      allowedAlgorithms: ['RS256'],
      verification: { iss: team, aud },
    });
  } catch (error) {
    console.error(`/admin refused a token: ${error instanceof Error ? error.name : 'unknown'}`);
    return c.notFound();
  }
  await next();
  // Nothing on the way may keep a page that only some may see.
  c.res.headers.set('Cache-Control', 'private, no-store');
  c.res.headers.set('X-Robots-Tag', 'noindex');
  return;
};

export const admin = new Hono<Env>();
admin.use('/admin', signedIn);
admin.use('/admin/*', signedIn);

admin.get(HISTORY, async (c) => {
  const none = new Headers();
  const stored = await c.env.DOWNLOADS?.get(HISTORY_KEY, { onlyIf: none, range: none });
  if (!stored?.body) return c.json([]);
  return c.body(stored.body, 200, { 'Content-Type': 'application/json; charset=utf-8' });
});

// The files of the build. A response from there cannot be changed, so it is copied.
admin.get('/admin/*', async (c) => {
  const file = await c.env.ASSETS.fetch(c.req.raw);
  return file.status === 404 ? c.notFound() : new Response(file.body, file);
});

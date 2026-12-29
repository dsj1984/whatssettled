import type { MiddlewareHandler } from 'hono';
import { verifyWithJwks } from 'hono/jwt';

export interface AccessBindings {
  /** Such as `https://name.cloudflareaccess.com`. Empty or missing closes everything. */
  ACCESS_TEAM?: string;
  /** The audience tag of the Access application, which is not a secret. */
  ACCESS_AUDIENCE?: string;
}

/**
 * Cloudflare Access asks who is there before a request gets here, and signs its answer. It guards
 * one hostname, and a Worker has others, so a request without that signature finds nothing.
 */
export const signedIn: MiddlewareHandler<{ Bindings: AccessBindings }> = async (c, next) => {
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

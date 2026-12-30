import { type AccessBindings, signedIn } from '@whatssettled/access';
import { resultsBy } from '@whatssettled/core/volunteer-results';
import { JOBS, USERS, type Volunteer } from '@whatssettled/core/volunteers';
import { Hono } from 'hono';
import type { RemoteDesk } from './desk/desk.ts';

type Env = { Bindings: AccessBindings };

/**
 * Who volunteers, what they did and what is left to do, for the site's /admin. It checks the sign-in itself, so that
 * a fault in the site's Worker does not open it.
 */
export function createAdmin(
  deskOf: (env: object) => Pick<RemoteDesk, 'volunteers' | 'volunteerWork' | 'jobsOverview'>,
): Hono<Env> {
  const admin = new Hono<Env>();
  admin.use(signedIn);
  admin.get(USERS, async (c) => {
    const people = await deskOf(c.env).volunteers();
    return c.json(
      people.map((one): Volunteer => {
        const results = resultsBy(one.accounts).filter(({ state }) => state !== 'withdrawn');
        return { ...one, name: results[0]?.person.name ?? null, results: results.length };
      }),
    );
  });
  admin.get(JOBS, async (c) => c.json(await deskOf(c.env).jobsOverview(Date.now())));
  admin.get('/admin/users/:file{[0-9a-f-]+\\.json}', async (c) => {
    const page = Number(c.req.query('page') ?? 1);
    if (!Number.isInteger(page) || page < 1) return c.notFound();
    const user = c.req.param('file').replace('.json', '');
    return c.json(await deskOf(c.env).volunteerWork(user, page));
  });
  return admin;
}

import { jobsFileSchema } from '@whatssettled/core/jobs';
import { createApp } from './app.ts';
import type { Desk, RemoteDesk } from './desk/desk.ts';

export { DeskObject } from './desk-object.ts';

interface Bindings {
  DESK: {
    getByName: (name: string) => { call: (name: keyof Desk, args: unknown[]) => Promise<unknown> };
  };
  LIMIT?: { limit: (ask: { key: string }) => Promise<{ success: boolean }> };
  /** Where this runs, such as `https://my.whatssettled.com`. */
  ORIGIN: string;
  /** `yes` lets everybody in. */
  OPEN: string;
  /** Accounts that may come in before, such as `github:123 google:456`. */
  ALLOWED: string;
  JOBS_URL: string;
  GITHUB_ID?: string;
  GITHUB_SECRET?: string;
  GOOGLE_ID?: string;
  GOOGLE_SECRET?: string;
  /** Stand-ins for tests. */
  GITHUB_SITE?: string;
  GITHUB_API?: string;
  STATEMENTS?: string;
}

function deskOf({ DESK }: Bindings): RemoteDesk {
  const stub = DESK.getByName('desk');
  return new Proxy({} as RemoteDesk, {
    get:
      (_, name) =>
      (...args: unknown[]) =>
        stub.call(name as keyof Desk, args),
  });
}

const client = (id?: string, secret?: string) => (id && secret ? { id, secret } : undefined);

const app = createApp((bindings) => {
  const env = bindings as Bindings;
  const github = client(env.GITHUB_ID, env.GITHUB_SECRET);
  const google = client(env.GOOGLE_ID, env.GOOGLE_SECRET);
  return {
    desk: deskOf(env),
    fetch: (input, init) => fetch(input, init),
    now: Date.now,
    statements: env.STATEMENTS ?? 'https://lefttosolve.com',
    open: env.OPEN === 'yes',
    allowed: env.ALLOWED.split(' '),
    isOverLimit: async (key) => Boolean(env.LIMIT && !(await env.LIMIT.limit({ key })).success),
    auth: {
      origin: env.ORIGIN,
      ...(github && { github }),
      ...(google && { google }),
      github_site: env.GITHUB_SITE ?? 'https://github.com',
      github_api: env.GITHUB_API ?? 'https://api.github.com',
    },
  };
});

/** Takes over the jobs that the last build of the site picked. */
async function syncJobs(env: Bindings): Promise<void> {
  const response = await fetch(env.JOBS_URL, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${env.JOBS_URL} answered ${response.status}`);
  const { jobs, fields } = jobsFileSchema.parse(await response.json());
  const desk = deskOf(env);
  const totals = await desk.sync(jobs, Date.now());
  await desk.setFields(fields);
  console.log(`Jobs: ${JSON.stringify(totals)}`);
}

export default {
  fetch: app.fetch,
  scheduled: (_event: unknown, env: Bindings) => syncJobs(env),
};

import { WorkerEntrypoint } from 'cloudflare:workers';
import { type OAuthHelpers, OAuthProvider } from '@cloudflare/workers-oauth-provider';
import type { AccessBindings } from '@whatssettled/access';
import { readJobsFile } from '@whatssettled/core/jobs';
import { createAdmin } from './admin.ts';
import { answerAgent, type Caller } from './agent.ts';
import { createApp, type Setup } from './app.ts';
import { type Bucket, backUp, restore } from './backup.ts';
import type { Desk, RemoteDesk } from './desk/desk.ts';
import { type Gate, throughGate } from './gate.ts';
import { refreshSamples } from './samples.ts';

export { DeskObject } from './desk-object.ts';

interface Limit {
  limit: (ask: { key: string }) => Promise<{ success: boolean }>;
}

interface Bindings extends AccessBindings {
  DESK: {
    getByName: (name: string) => { call: (name: keyof Desk, args: unknown[]) => Promise<unknown> };
  };
  /** Which of the objects holds the accounts. Another name is another, empty one. */
  DESK_NAME: string;
  /** Private, with a copy of the desk for each of the last days. */
  BACKUPS: Bucket;
  /** The day, such as `2027-01-31`, of the copy that an empty desk is filled from. */
  RESTORE?: string;
  LIMIT?: Limit;
  /** For connected agents, of which one person may have many at work. */
  AGENT_LIMIT?: Limit;
  /** For every request but those of agents, by address. */
  READ_LIMIT?: Limit;
  REGISTER_LIMIT?: Limit;
  /** Where this runs, such as `https://my.whatssettled.com`. */
  ORIGIN: string;
  /** `yes` lets everybody in. */
  OPEN: string;
  /** Accounts that may come in before, such as `github:123 google:456`. */
  ALLOWED: string;
  JOBS_URL: string;
  SAMPLES_URL: string;
  GITHUB_ID?: string;
  GITHUB_SECRET?: string;
  GOOGLE_ID?: string;
  GOOGLE_SECRET?: string;
  /** At least 20 characters, or it is not used. */
  REVIEW_PASSWORD?: string;
  /** Stand-ins for tests. */
  GITHUB_SITE?: string;
  GITHUB_API?: string;
  STATEMENTS?: string;
}

function deskOf({ DESK, DESK_NAME }: Bindings): RemoteDesk {
  const stub = DESK.getByName(DESK_NAME);
  return new Proxy({} as RemoteDesk, {
    get:
      (_, name) =>
      (...args: unknown[]) =>
        stub.call(name as keyof Desk, args),
  });
}

const client = (id?: string, secret?: string) => (id && secret ? { id, secret } : undefined);

const overLimit = (limit?: Limit) => async (key: string) =>
  Boolean(limit && !(await limit.limit({ key })).success);

function setupOf(env: Bindings): Omit<Setup, 'oauth'> {
  const github = client(env.GITHUB_ID, env.GITHUB_SECRET);
  const google = client(env.GOOGLE_ID, env.GOOGLE_SECRET);
  return {
    desk: deskOf(env),
    fetch: (input, init) => fetch(input, init),
    now: Date.now,
    statements: env.STATEMENTS ?? 'https://lefttosolve.com',
    open: env.OPEN === 'yes',
    allowed: env.ALLOWED.split(' '),
    ...(env.REVIEW_PASSWORD &&
      env.REVIEW_PASSWORD.length >= 20 && { reviewPassword: env.REVIEW_PASSWORD }),
    isOverLimit: overLimit(env.LIMIT),
    auth: {
      origin: env.ORIGIN,
      ...(github && { github }),
      ...(google && { google }),
      github_site: env.GITHUB_SITE ?? 'https://github.com',
      github_api: env.GITHUB_API ?? 'https://api.github.com',
    },
  };
}

const app = createApp((bindings) => {
  const env = bindings as Bindings & { OAUTH_PROVIDER: OAuthHelpers };
  return { ...setupOf(env), oauth: env.OAUTH_PROVIDER };
});

/** Lets AI apps connect by OAuth, and asks for a token in front of /mcp. */
function providerOf({ ORIGIN }: Bindings): OAuthProvider<Bindings> {
  return new OAuthProvider<Bindings>({
    apiRoute: '/mcp',
    apiHandler: {
      fetch: (request: Request, env: Bindings, { props }: { props: Caller }) =>
        answerAgent(
          request,
          { ...setupOf(env), origin: ORIGIN, isOverLimit: overLimit(env.AGENT_LIMIT) },
          props,
        ),
    },
    defaultHandler: {
      fetch: (request: Request, env: Bindings) => app.fetch(request, env),
    },
    authorizeEndpoint: '/authorize',
    tokenEndpoint: '/oauth/token',
    clientRegistrationEndpoint: '/oauth/register',
    scopesSupported: ['jobs'],
    requiredScopes: ['jobs'],
    resourceMetadata: {
      resource: `${ORIGIN}/mcp`,
      authorization_servers: [ORIGIN],
      resource_name: 'What’s Settled jobs',
    },
    clientIdMetadataDocumentEnabled: true,
    // An app that is used stays connected, and one that is not falls away.
    refreshTokenIdleTTL: 90 * 86_400,
  });
}
type Context = Parameters<OAuthProvider<Bindings>['fetch']>[2];
let provider: OAuthProvider<Bindings> | undefined;

/** Takes over the jobs that the last build of the site picked. */
async function syncJobs(env: Bindings): Promise<void> {
  const response = await fetch(env.JOBS_URL, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${env.JOBS_URL} answered ${response.status}`);
  const { jobs, fields, known_lists, known_titles, skipped } = readJobsFile(await response.json());
  const desk = deskOf(env);
  const totals = await desk.sync(jobs, Date.now());
  await desk.setFields(fields);
  await desk.setKnownLists(known_lists, known_titles);
  console.log(`Jobs: ${JSON.stringify(totals)}`);
  if (skipped > 0) console.warn(`${skipped} jobs could not be read and were left out`);
  const { fetch: ask, statements, now } = setupOf(env);
  await refreshSamples(desk, { fetch: ask, statements, samplesUrl: env.SAMPLES_URL }, now());
}

async function everyHour(env: Bindings): Promise<void> {
  const desk = deskOf(env);
  if (env.RESTORE && !(await desk.hasPeople())) {
    console.log(`Restored: ${JSON.stringify(await restore(desk, env.BACKUPS, env.RESTORE))}`);
  }
  // Each goes on when the other fails, and a failure of either shows in the logs of Cloudflare.
  const [backup, jobs] = await Promise.allSettled([
    // An empty desk would take the place of the last good copies.
    desk.hasPeople().then((has) => has && backUp(desk, env.BACKUPS, Date.now())),
    syncJobs(env),
  ]);
  for (const one of [backup, jobs]) if (one.status === 'rejected') throw one.reason;
}

const admin = createAdmin((env) => deskOf(env as Bindings));

/** For the site's /admin. No address leads here, only the binding of a Worker of ours. */
export class Admin extends WorkerEntrypoint<Bindings> {
  fetch(request: Request) {
    return admin.fetch(request, this.env);
  }
}

export default {
  fetch(request: Request, env: Bindings, context: Context) {
    provider ??= providerOf(env);
    const behind = provider;
    const limits = { read: overLimit(env.READ_LIMIT), register: overLimit(env.REGISTER_LIMIT) };
    return throughGate(
      request,
      {
        isOverLimit: (limit, key) => limits[limit](key),
        cache: (globalThis as unknown as { caches: { default: Gate['cache'] } }).caches.default,
        waitUntil: (work) => context.waitUntil(work),
      },
      () => behind.fetch(request, env, context),
    );
  },
  scheduled: (_event: unknown, env: Bindings) => everyHour(env),
};

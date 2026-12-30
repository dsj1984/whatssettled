import { WorkerEntrypoint } from 'cloudflare:workers';
import { type OAuthHelpers, OAuthProvider } from '@cloudflare/workers-oauth-provider';
import type { AccessBindings } from '@whatssettled/access';
import { jobsFileSchema } from '@whatssettled/core/jobs';
import { createAdmin } from './admin.ts';
import { answerAgent, type Caller } from './agent.ts';
import { createApp, type Setup } from './app.ts';
import type { Desk, RemoteDesk } from './desk/desk.ts';
import { refreshSamples } from './samples.ts';

export { DeskObject } from './desk-object.ts';

interface Bindings extends AccessBindings {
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
  SAMPLES_URL: string;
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
    isOverLimit: async (key) => Boolean(env.LIMIT && !(await env.LIMIT.limit({ key })).success),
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
        answerAgent(request, { ...setupOf(env), origin: ORIGIN }, props),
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
  const { jobs, fields } = jobsFileSchema.parse(await response.json());
  const desk = deskOf(env);
  const totals = await desk.sync(jobs, Date.now());
  await desk.setFields(fields);
  console.log(`Jobs: ${JSON.stringify(totals)}`);
  const { fetch: ask, statements, now } = setupOf(env);
  await refreshSamples(desk, { fetch: ask, statements, samplesUrl: env.SAMPLES_URL }, now());
}

const admin = createAdmin((env) => deskOf(env as Bindings));

/** For the site's /admin. No address leads here, only the binding of a Worker of ours. */
export class Admin extends WorkerEntrypoint<Bindings> {
  fetch(request: Request) {
    return admin.fetch(request, this.env);
  }
}

/**
 * Apps that can do both should register, rather than point to a document about themselves. The
 * library refuses such a document for small faults, and every app we know of can register. Apps
 * that connected with a document keep working.
 */
async function askToRegister(response: Response): Promise<Response> {
  if (!response.ok) return response;
  const { client_id_metadata_document_supported: _, ...metadata } = (await response.json()) as {
    client_id_metadata_document_supported?: boolean;
  };
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return new Response(JSON.stringify(metadata), { status: response.status, headers });
}

export default {
  async fetch(request: Request, env: Bindings, context: Context) {
    provider ??= providerOf(env);
    const response = await provider.fetch(request, env, context);
    return new URL(request.url).pathname.startsWith('/.well-known/oauth-authorization-server')
      ? askToRegister(response)
      : response;
  },
  scheduled: (_event: unknown, env: Bindings) => syncJobs(env),
};

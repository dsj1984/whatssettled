import { SITE_ORIGIN } from '@whatssettled/core/text';
import { type Context, Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Assets } from '../packs/read.ts';
import { ADVICE, LICENSE } from './advice.ts';
import { badgeSvg } from './badge.ts';
import type { ClaimOut, ProblemOut } from './contract.ts';
import { ApiError } from './errors.ts';
import { page, readPage } from './pages.ts';
import { canonicalRef, ownId } from './refs.ts';
import { AssetRepository, type Repository } from './repository.ts';
import { matchedStatus, unmatchedStatus } from './status.ts';
import type { LongLists, Meta, Target } from './stored.ts';

export interface ApiBindings {
  ASSETS: Assets;
  /** Absent in previews made before it existed, and in tests. */
  API_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

interface ApiEnv {
  Bindings: ApiBindings;
  Variables: { repository: Repository; meta: Meta };
}

const MAX_REF_LENGTH = 500;
const MAX_CANDIDATES = 20;

const repositories = new WeakMap<Assets, Repository>();
function repositoryFor(assets: Assets): Repository {
  const known = repositories.get(assets) ?? new AssetRepository(assets);
  repositories.set(assets, known);
  return known;
}

function reply(c: Context<ApiEnv>, body: object): Response {
  const { data_as_of } = c.get('meta');
  return c.json({ ...body, data_as_of, license: LICENSE });
}

function unique<T>(items: readonly (T | undefined)[]): T[] {
  return [...new Set(items.filter((item) => item !== undefined))];
}

/** The targets of one of our IDs, or the error that says why there are none. */
async function byId(c: Context<ApiEnv>, letter: string): Promise<[Target, ProblemOut]> {
  const given = c.req.param('id') ?? '';
  const id = ownId(given);
  if (!id?.startsWith(letter)) {
    throw new ApiError('not-found', `An ID here looks like ${letter}7.`);
  }
  const repository = c.get('repository');
  const [target] = await repository.targets(id);
  if (!target) throw new ApiError('not-found', `No ${id} was ever issued.`);
  if (!target.problem) throw new ApiError('removed', `${id} was removed, and nothing replaced it.`);
  return [target, await repository.problem(target.problem)];
}

function knownFilter(
  name: string,
  value: string | null,
  known: readonly string[] = [],
): string | null {
  if (value === null || known.includes(value)) return value;
  let shown = known.length <= 20 ? ` It can be ${known.join(', ')}.` : '';
  if (name === 'field') shown = ` IDs can change. They are listed at ${SITE_ORIGIN}/api/v1/fields`;
  throw new ApiError('bad-request', `${value} is not a ${name}.${shown}`);
}

type Asked = Pick<Context<{ Bindings: ApiBindings }>, 'env' | 'req'>;
/** There are no accounts, so an address is all there is to count by. */
export async function isOverLimit({ env, req }: Asked): Promise<boolean> {
  const key = req.header('CF-Connecting-IP');
  return Boolean(key && env.API_LIMIT && !(await env.API_LIMIT.limit({ key })).success);
}

const api = new Hono<ApiEnv>().basePath('/api/v1');

api.use(
  cors({ origin: '*', allowMethods: ['GET', 'HEAD'], exposeHeaders: ['ETag', 'Retry-After'] }),
);

api.use(async (c, next) => {
  if (await isOverLimit(c)) {
    const response = new ApiError(
      'too-many-requests',
      'The limit is 20 requests in 10 seconds. To read everything, use https://whatssettled.com/api#downloads',
    ).toResponse();
    response.headers.set('Retry-After', '10');
    return response;
  }
  const repository = repositoryFor(c.env.ASSETS);
  const meta = await repository.meta();
  c.set('repository', repository);
  c.set('meta', meta);
  const etag = `W/"${meta.build}"`;
  await next();
  if (c.res.status !== 200) return undefined;
  c.header('ETag', etag);
  c.header('Cache-Control', 'public, max-age=300');
  const known = c.req.header('If-None-Match')?.split(',') ?? [];
  if (known.some((tag) => tag.trim() === etag)) c.res = c.body(null, 304);
  return undefined;
});

api.get('/status', async (c) => {
  const ref = c.req.query('ref')?.trim() ?? '';
  if (ref === '' || ref.length > MAX_REF_LENGTH) {
    throw new ApiError(
      'bad-request',
      `Give an identifier of at most ${MAX_REF_LENGTH} characters, such as ?ref=erdos:124.`,
    );
  }
  const repository = c.get('repository');
  const targets = await repository.targets(canonicalRef(ref));
  const matched = targets.filter((target) => target.problem);
  const problems = unique(matched.map((target) => target.problem));
  const [only] = problems;
  if (only && problems.length === 1) {
    return reply(c, matchedStatus(ref, matched, await repository.problem(only)));
  }
  const entries = targets.filter((target) => target.entry);
  const [first] = entries;
  if (problems.length === 0) {
    if (first?.entry && first.record && entries.length === 1) {
      return reply(c, unmatchedStatus(ref, first.record, first.entry));
    }
    if (targets.some((target) => target.removed)) {
      throw new ApiError('removed', `${ref} was removed, and nothing replaced it.`, { ref });
    }
    if (entries.length === 0) {
      throw new ApiError(
        'not-found',
        'No identifier or full name here matches it. To search, use https://whatssettled.com/downloads/latest/index.json',
        {
          ref,
          advice: ADVICE.unknown,
        },
      );
    }
  }
  const found = await Promise.all(
    problems.slice(0, MAX_CANDIDATES).map((id) => repository.problem(id)),
  );
  const candidates = [
    ...found.map(({ id, title, url }) => ({ ref: id, title, url })),
    ...entries.flatMap(({ record, entry }) =>
      record && entry && problems.length === 0
        ? [{ ref: record, title: entry.title, url: entry.url }]
        : [],
    ),
  ].slice(0, MAX_CANDIDATES);
  throw new ApiError('ambiguous', 'Ask again with the ref of the one you mean.', {
    ref,
    candidates,
  });
});

api.get('/problems/:id', async (c) => {
  const [target, problem] = await byId(c, 'P');
  return reply(c, { ...problem, redirected_from: target.redirected_from ?? null });
});

api.get('/problems/:id/badge.svg', async (c) => {
  const [, problem] = await byId(c, 'P');
  return c.body(badgeSvg(problem.short_status.text), 200, {
    'Content-Type': 'image/svg+xml; charset=utf-8',
  });
});

api.get('/statements/:id', async (c) => {
  const [target, problem] = await byId(c, 'S');
  const statement = problem.statements.find(({ id }) => id === target.statement);
  if (!statement) throw new Error(`${target.statement} is not in the file of ${problem.id}`);
  return reply(c, {
    ...statement,
    problem_title: problem.title,
    redirected_from: target.redirected_from ?? null,
  });
});

api.get('/claims/:id', async (c) => {
  const [target, problem] = await byId(c, 'C');
  const claim = problem.claims.find(({ id }: ClaimOut) => id === target.claim);
  if (!claim) throw new Error(`${target.claim} is not in the file of ${problem.id}`);
  return reply(c, claim);
});

function filteredList(name: keyof LongLists) {
  return async (c: Context<ApiEnv>) => {
    const query = new URL(c.req.url).searchParams;
    const meta = c.get('meta');
    const filters = Object.fromEntries(
      Object.entries(meta.lists[name].filters).map(([filter, known]) => [
        filter,
        knownFilter(filter, query.get(filter), known),
      ]),
    );
    return reply(c, await c.get('repository').page(name, filters, readPage(query, meta)));
  };
}
api.get('/problems', filteredList('problems'));
api.get('/discrepancies', filteredList('discrepancies'));

api.get('/changes', async (c) => {
  const query = new URL(c.req.url).searchParams;
  const since = query.get('since');
  const from = since === null ? 0 : Date.parse(since);
  if (Number.isNaN(from) || (since !== null && !/^\d{4}-\d{2}-\d{2}/.test(since))) {
    throw new ApiError('bad-request', 'since is a date or time such as 2026-12-24.');
  }
  const items = (await c.get('repository').list('changes')).filter(
    ({ at }) => Date.parse(at) >= from,
  );
  return reply(c, page(items, readPage(query, c.get('meta'))));
});

api.get('/sources', async (c) => reply(c, { items: await c.get('repository').list('sources') }));

api.get('/fields', async (c) => {
  const repository = c.get('repository');
  const [domains, items] = await Promise.all([
    repository.list('domains'),
    repository.list('fields'),
  ]);
  return reply(c, { domains, items });
});

api.all('/*', () => {
  throw new ApiError(
    'not-found',
    'There is no such endpoint. They are listed at https://whatssettled.com/api',
  );
});

api.onError((error) => {
  if (error instanceof ApiError) return error.toResponse();
  console.error(error);
  return new ApiError('server-error', 'Try again in a minute.').toResponse();
});

export { api };

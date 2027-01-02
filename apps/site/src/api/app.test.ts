import { HEADLINE_RULES } from '@whatssettled/core';
import type { Entry } from '@whatssettled/pipeline';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { z } from 'zod';
import { must } from '../lib/dataset.ts';
import { ALL_HEADLINES } from '../lib/headline-rules.ts';
import { states } from '../lib/testing.ts';
import { createWorker } from '../worker/worker.ts';
import { ADVICE } from './advice.ts';
import { buildApiFiles } from './build.ts';
import { checkRow } from './check.ts';
import * as contract from './contract.ts';
import { openApiDocument } from './openapi.ts';
import { matchedStatus } from './status.ts';

const NOW = '2026-12-23T20:00:00Z';

/** An entry that a registry lists and nobody has matched. */
function unmatched(nativeId: string, sequence?: string) {
  const url = `https://example.org/${nativeId}`;
  const row = {
    id: `example-registry:${nativeId}`,
    source_id: 'example-registry',
    native_id: nativeId,
    url,
    first_seen: NOW,
    last_seen: NOW,
    gone_at: null,
  };
  const entry = {
    id: row.id,
    sourceId: row.source_id,
    version: { observed_at: NOW },
    record: {
      native_id: nativeId,
      title: `Entry ${nativeId}`,
      url,
      derived_from: null,
      derived_version: null,
    },
    facts: {
      actors: [],
      positions: [{ value: 'open', original_word: 'unsolved', source_url: url, asserted_at: null }],
      refs: sequence ? [{ scheme: 'oeis', value: sequence, relation: 'cites' }] : [],
    },
    gone: false,
  } as unknown as Entry;
  return { row, entry };
}

const extra = [
  unmatched('lonely', 'A000001'),
  unmatched('one', 'A000002'),
  unmatched('two', 'A000002'),
];
const index = {
  ...states,
  data: {
    ...states.data,
    source_records: [...states.data.source_records, ...extra.map(({ row }) => row)],
    changes: Array.from({ length: 3 }, (_, i) => ({
      id: `h_${i}`,
      statement_id: 'S900',
      at: `2026-12-2${i}T00:00:00Z`,
      kind: 'headline' as const,
      before_text: null,
      after_text: `Change ${i}`,
      source_url: 'https://example.org/change',
    })),
  },
};
const app = createWorker(async () => new Response());
const files = new Map(
  buildApiFiles(
    index,
    (record) => extra.find(({ entry }) => entry.id === record.id)?.entry ?? null,
    'code',
  ),
);

const read = vi.fn();
const assets = (from: ReadonlyMap<string, string | Uint8Array>) => ({
  fetch: async (input: RequestInfo | URL) => {
    const name = new URL(String(input)).pathname.replace('/data/api/', '');
    read(name);
    const file = from.get(name);
    if (file === undefined) return new Response('Page not found', { status: 404 });
    return new Response(typeof file === 'string' ? file : Buffer.from(file));
  },
});
let env: Record<string, unknown>;
beforeEach(() => {
  read.mockClear();
  env = { ASSETS: assets(files) };
});

const get = (path: string, headers: Record<string, string> = {}) =>
  app.request(`https://example.org/api/v1${path}`, { headers }, env);

async function answer<T extends z.ZodType>(path: string, schema: T): Promise<z.output<T>> {
  const response = await get(path);
  expect(response.status, path).toBe(200);
  return schema.parse(await response.json());
}
const statusOf = (ref: string) => answer(`/status?ref=${encodeURIComponent(ref)}`, contract.status);
async function problem(path: string) {
  const response = await get(path);
  expect(response.headers.get('Content-Type')).toBe('application/problem+json');
  expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
  const body = contract.problemDetails.parse(await response.json());
  expect(body.status).toBe(response.status);
  return body;
}

it('stores only answers that match the published schema', () => {
  // Building them above has checked them all.
  expect(() => checkRow('sources', { id: 'x' })).toThrow('sources x does not match the API schema');
});

describe('status', () => {
  it('answers about exactly the statement that a Lean name states', async () => {
    const body = await statusOf('Example.unclaimed');
    expect(body.match).toMatchObject({ statement: 'S903', problem: 'P903', scope: 'statement' });
    expect(body.headline?.rule).toBe('H13');
    expect(body.advice).toBe(ADVICE.open);
    expect(body.positions).toMatchObject([
      { source: 'example-registry', value: 'open', original_word: 'open', independent: true },
    ]);
  });

  it('does not take a name for another one that only looks like it', async () => {
    expect((await statusOf('example.UNCLAIMED')).match.statement).toBe('S903');
    expect(await problem("/status?ref=Example.unclaimed'")).toMatchObject({
      status: 404,
      advice: ADVICE.unknown,
    });
  });

  it('warns with every answer about medicine', async () => {
    expect((await statusOf('S949')).caution).toContain('not medical advice');
    expect((await answer('/problems/P949', contract.problemAnswer)).caution).not.toBeNull();
    expect((await statusOf('S941')).caution).toBeNull();
  });

  it('says who stands behind each value', async () => {
    const { vector, advice } = await statusOf('S901');
    expect(vector?.community_accepted).toEqual({
      value: 'accepted',
      actors: ['example-journal'],
      by_claimant_only: false,
      asserted_at: '2026-12-01',
    });
    expect(vector?.claimed?.by_claimant_only).toBe(true);
    expect(vector?.replicated).toBeNull();
    expect(advice).toBe(ADVICE.settled);
  });

  it('gives no single answer for a problem whose main statements differ', async () => {
    const body = await statusOf('P7');
    expect(body.match).toMatchObject({ statement: null, problem: 'P7', scope: 'problem' });
    expect(body.headline).toBeNull();
    expect(body.advice).toBe(ADVICE.mixed);
    expect(
      new Set(body.other_statements.map(({ headline }) => headline.rule)).size,
    ).toBeGreaterThan(1);
  });

  it('gives no single answer for a name that can mean one variant', async () => {
    const whole = await answer('/problems/P7', contract.problemOut.loose());
    const agreeing = whole.statements.map((statement, i) => ({
      ...statement,
      role: i === 0 ? ('main' as const) : ('variant' as const),
    }));
    const split = { ...whole, statements: agreeing };
    const target = { text: null, rule: 'name', problem: 'P7' };
    expect(matchedStatus('weak BSD', [target], split).match.statement).toBeNull();
    const byTitle = matchedStatus('BSD conjecture', [{ ...target, rule: 'title' }], split);
    expect(byTitle.match.statement).toBe('S21');
  });

  it('gives new papers as leads, and the advice says who read them', async () => {
    const { papers } = await answer('/problems/P930', contract.problemAnswer);
    expect(papers).toHaveLength(5);
    expect(papers[0]).toMatchObject({
      says: 'settles',
      statements: ['S980'],
      read_by: 'example-model',
      withdrawn: false,
    });
    const status = await statusOf('S980');
    expect(status.headline?.rule).toBe('H15');
    expect(status.advice).toBe(ADVICE.paper);
    expect(status.claims).toEqual([]);
  });

  it('lists every claim, and not only the strongest one', async () => {
    const { claims } = await statusOf('S900');
    expect(claims.map(({ claim }) => claim).sort()).toEqual(['C900', 'C901']);
    const claim = claims.find((each) => each.claim === 'C900');
    expect(claim?.statements).toEqual([{ statement: 'S900', effect: 'proves' }]);
    expect(claim?.checks.map(({ actor_name }) => actor_name)).toContain('Ada Example');
    expect(claim?.checks.map(({ dimension }) => dimension)).not.toContain('claimed');
    const levels = claims.map(({ level }) => level);
    expect(levels).toEqual(levels.toSorted((a, b) => b - a));
  });

  it('does not look like agreement when it covers several statements', async () => {
    const body = await statusOf('P7');
    expect(body.positions).toBeNull();
    const each = body.other_statements.flatMap(({ discrepancies }) => discrepancies);
    expect(each.length).toBeGreaterThan(0);
    expect(body.discrepancies).toEqual([...new Set(each)].sort());
    expect(body.other_statements.some(({ positions }) => positions.length > 0)).toBe(true);
    expect(body.claims.length).toBeGreaterThan(0);
  });

  it('gives the advice of the rule when only the details of the headlines differ', async () => {
    const whole = await answer('/problems/P7', contract.problemOut.loose());
    const statements = whole.statements.map((statement, i) => ({
      ...statement,
      role: 'main' as const,
      headline: { rule: 'H6', text: `A proof is claimed. Detail ${i}.` },
    }));
    const target = { text: null, rule: 'title', problem: 'P7' };
    const body = matchedStatus('BSD conjecture', [target], { ...whole, statements });
    expect(body.headline).toBeNull();
    expect(body.advice).toBe(ADVICE.checked);
  });

  it('follows a merge, and says so', async () => {
    const { match } = await statusOf('P904');
    expect(match).toMatchObject({ problem: 'P903', redirected_from: 'P904' });
  });

  it('has an answer for every headline rule', async () => {
    const byRule = new Map(
      index.data.statement_status.map((row) => [row.headline_rule, row.statement_id]),
    );
    expect([...byRule.keys()].toSorted()).toEqual(HEADLINE_RULES.toSorted());
    expect(HEADLINE_RULES.toSorted()).toEqual(ALL_HEADLINES.map(({ rule }) => rule).toSorted());
    const { statements } = index;
    for (const [rule, id] of byRule) {
      const problem = must(index.problems, must(statements, id).problem_id);
      expect((await statusOf(id)).match.problem, rule).toBe(problem.id);
    }
  });

  it('gives the source its own word for an entry that is not matched', async () => {
    for (const ref of ['example-registry:lonely', 'https://example.org/lonely', 'oeis:A000001']) {
      const body = await statusOf(ref);
      expect(body.match).toMatchObject({ statement: null, record: 'example-registry:lonely' });
      expect(body.positions).toMatchObject([{ value: 'open', original_word: 'unsolved' }]);
      expect(body.advice).toBe(ADVICE.unmatched);
    }
  });

  it('lists what an identifier can mean instead of picking one', async () => {
    const body = await problem('/status?ref=oeis:A000002');
    expect(body.status).toBe(409);
    expect(body.candidates?.map(({ ref }) => ref)).toEqual([
      'example-registry:one',
      'example-registry:two',
    ]);
  });

  it.each(['', '?ref=', `?ref=${'x'.repeat(501)}`])('refuses %s', async (query) => {
    expect((await problem(`/status${query}`)).status).toBe(400);
  });

  it.each(['constructor', '__proto__', '../../secret', '%00'])('finds no %s', async (ref) => {
    expect((await problem(`/status?ref=${encodeURIComponent(ref)}`)).status).toBe(404);
  });
});

describe('one entry', () => {
  it('returns a problem, a statement and a claim that point at each other', async () => {
    const whole = await answer('/problems/P900', contract.problemAnswer);
    expect(whole.claims.map(({ id }) => id).sort()).toEqual(['C900', 'C901']);
    const statement = await answer('/statements/S900', contract.statementAnswer);
    expect(statement).toMatchObject({ problem: 'P900', problem_title: whole.title });
    const claim = await answer('/claims/C900', contract.claimAnswer);
    expect(claim).toMatchObject({ statements: [{ statement: 'S900', effect: 'proves' }] });
    expect(claim.assertions.map(({ actor_name }) => actor_name)).toContain('Ada Example');
  });

  it('follows a merged problem', async () => {
    const body = await answer('/problems/P904', contract.problemAnswer);
    expect(body).toMatchObject({ id: 'P903', redirected_from: 'P904' });
  });

  it.each(['/problems/P9999', '/problems/S900', '/claims/x', '/nothing', '/'])(
    'has no %s',
    async (path) => {
      expect((await problem(path)).status).toBe(404);
    },
  );
});

describe('lists', () => {
  it('pages through everything once', async () => {
    const seen: string[] = [];
    let cursor: string | null = '';
    while (cursor !== null) {
      const query: string = cursor ? `&cursor=${cursor}` : '';
      const body = await answer(`/problems?limit=4${query}`, contract.problemList);
      seen.push(...body.items.map(({ id }) => id));
      expect(body.total).toBeGreaterThan(4);
      cursor = body.next_cursor;
    }
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen).toHaveLength((await answer('/problems', contract.problemList)).total);
  });

  it('refuses a cursor after the data changed, or with other filters', async () => {
    const { next_cursor } = await answer('/problems?limit=1', contract.problemList);
    expect((await problem(`/problems?headline=H1&cursor=${next_cursor}`)).status).toBe(400);
    env = { ASSETS: assets(new Map(buildApiFiles(index, () => null, 'other code'))) };
    expect((await problem(`/problems?cursor=${next_cursor}`)).status).toBe(409);
  });

  it('filters', async () => {
    const claimed = await answer('/problems?headline=H1', contract.problemList);
    expect(claimed.items.map(({ id }) => id)).toEqual(['P900']);
    const all = await answer('/problems?field=mathematics', contract.problemList);
    const findings = await answer('/problems?field=psychology', contract.problemList);
    expect(findings.items[0]?.headlines[0]?.rule).toMatch(/^E/);
    const results = await answer('/problems?field=computer-science', contract.problemList);
    expect(results.items[0]?.headlines[0]?.rule).toMatch(/^C/);
    const health = await answer('/problems?field=medicine', contract.problemList);
    const schemes = await answer('/problems?field=cryptography', contract.problemList);
    expect(schemes.items[0]?.headlines[0]?.rule).toMatch(/^K/);
    const periods = await answer('/problems?field=archeology', contract.problemList);
    expect(periods.items[0]?.headlines[0]?.rule).toMatch(/^I/);
    const { total } = await answer('/problems', contract.problemList);
    const listed = await answer('/problems?field=physics', contract.problemList);
    const others = [findings, results, health, listed, schemes, periods].reduce(
      (sum, list) => sum + list.total,
      0,
    );
    expect(all.total + others).toBe(total);
    const disputed = await answer('/discrepancies?type=evidence_ahead', contract.discrepancyList);
    expect(disputed.items.length).toBeGreaterThan(0);
    expect(disputed.items.every(({ type }) => type === 'evidence_ahead')).toBe(true);
    const clay = await answer('/discrepancies?source=clay', contract.discrepancyList);
    expect(clay.items.every(({ left }) => left?.source === 'clay')).toBe(true);
    const changes = await answer('/changes?since=2026-12-21', contract.changeList);
    expect(changes.items.map(({ after_text }) => after_text)).toEqual(['Change 2', 'Change 1']);
    await answer('/sources', contract.sourceList);
  });

  it.each([
    '/problems?field=alchemy',
    '/problems?headline=H99',
    '/problems?limit=0',
    '/problems?limit=201',
    '/problems?cursor=%F0%9F%98%80',
    '/problems?cursor=W10',
    '/discrepancies?type=x',
    '/discrepancies?source=x',
    '/changes?since=yesterday',
  ])('refuses %s', async (path) => {
    expect((await problem(path)).status).toBe(400);
  });
});

it('lists the fields with the counts of their lists, and sources that exist', async () => {
  const answer = contract.fieldList.parse(await (await get('/fields')).json());
  const sources = contract.sourceList.parse(await (await get('/sources')).json());
  const known = sources.items.map(({ id }) => id);
  expect(answer.items.length).toBeGreaterThan(3);
  for (const { id, problems, open, settled, parent, ...item } of answer.items) {
    const list = contract.problemList.parse(await (await get(`/problems?field=${id}`)).json());
    expect(list.total, id).toBe(problems);
    expect(open + settled, id).toBeLessThanOrEqual(problems);
    expect(parent, id).toBe(id.includes('/') ? id.split('/')[0] : null);
    expect(known).toEqual(expect.arrayContaining(item.sources.map((source) => source.id)));
  }
  expect(answer.domains.find(({ id }) => id === 'math')?.problems).toBeGreaterThan(0);
});

describe('serving', () => {
  it('is readable from any site, and cheap to ask again', async () => {
    const first = await get('/sources');
    expect(first.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(first.headers.get('Cache-Control')).toBe('public, max-age=300');
    const etag = first.headers.get('ETag') ?? '';
    const again = await get('/sources', { 'If-None-Match': etag });
    expect(again.status).toBe(304);
    expect(await again.text()).toBe('');
  });

  it('reads at most two files for a lookup, besides the facts about the build', async () => {
    await statusOf('Example.unclaimed');
    expect(read.mock.calls.flat().filter((name) => name !== 'meta.json')).toHaveLength(2);
  });

  it('stops an address that asks too often', async () => {
    const limit = vi.fn(async () => ({ success: false }));
    env.API_LIMIT = { limit };
    const response = await get('/sources', { 'CF-Connecting-IP': '192.0.2.1' });
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('10');
    expect(limit).toHaveBeenCalledWith({ key: '192.0.2.1' });
  });

  it('says nothing about the inside when it fails, and recovers', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const missing = new Map(files);
    missing.delete('sources.json');
    env = { ASSETS: assets(missing) };
    const body = await problem('/sources');
    expect(body).toMatchObject({ status: 500, detail: 'Try again in a minute.' });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
    missing.set('sources.json', files.get('sources.json') ?? '');
    expect((await get('/sources')).status).toBe(200);
  });
});

it('describes every endpoint, with every reference resolved', () => {
  const document = openApiDocument('https://example.org');
  const text = JSON.stringify(document);
  const names = Object.keys(document.components.schemas);
  for (const [, name] of text.matchAll(/"#\/components\/schemas\/([^"]+)"/g)) {
    expect(names).toContain(name);
  }
  expect(text).not.toContain('"$ref":"#/$defs');
  expect(Object.keys(document.paths)).toHaveLength(10);
});

describe('badges', () => {
  it('show the short status, and may be shown on any site', async () => {
    const { short_status } = await answer('/problems/P903', contract.problemAnswer);
    expect(short_status).toEqual({ text: 'Open', note: null });
    const response = await get('/problems/P903/badge.svg');
    expect(response.headers.get('Content-Type')).toBe('image/svg+xml; charset=utf-8');
    expect(response.headers.get('Cross-Origin-Resource-Policy')).toBe('cross-origin');
    expect(await response.text()).toContain('aria-label="What’s Settled: Open"');
  });

  it('do not exist for an ID that was never issued', async () => {
    await expect(problem('/problems/P999999/badge.svg')).resolves.toMatchObject({ status: 404 });
  });
});

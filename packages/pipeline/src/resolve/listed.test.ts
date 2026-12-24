import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type Adapter, defineAdapter, defineManifest, nameActor } from '@whatssettled/adapter-kit';
import { RecordStore } from '@whatssettled/core/record-store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { linkClaims } from '../claims/index.ts';
import { derive } from '../derive.ts';
import { ingest } from '../ingest.ts';
import { resolve } from './index.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..');

const thing = z.object({
  id: z.string(),
  key: z.string().nullable(),
  value: z.string(),
  title: z.string().default('Kepler-1 b'),
  subfields: z.array(z.string()).default(['2614']),
  tier: z.enum(['formal', 'empirical']).default('formal'),
  opens: z.boolean().default(true),
  saidBy: z.string().nullable().default(null),
  days: z.string().default('9.6'),
  /** The paper it rests on. */
  doi: z.string().nullable().default(null),
  /** What the paper is about, by the key of its page. */
  about: z.string().nullable().default(null),
});
type Thing = z.input<typeof thing>;

/** A list of invented things. What it holds changes from run to run. */
function list(id: string, things: () => Thing[], papers = false): Adapter {
  const url = `https://example.org/${id}`;
  return defineAdapter({
    manifest: defineManifest({
      id,
      name: `List ${id}`,
      homeUrl: url,
      role: 'registry',
      kind: 'file',
      state: 'live',
      cadence: 'daily',
      minIntervalMs: 0,
      staleAfterHours: 72,
      upstream: null,
      tiers: ['formal', 'empirical'],
      pages: papers ? 'papers' : null,
      file: { url },
      license: { spdx: 'CC0-1.0', note: null, checkedAt: '2026-12-24' },
      access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-24' },
      attribution: id,
      stores: Object.keys(thing.shape),
    }),
    parserVersion: '1',
    probe: () => Promise.resolve(null),
    async *fetch() {
      yield { name: 'all', url, body: JSON.stringify(things()), context: {} };
    },
    parse: (item) =>
      z
        .array(thing)
        .parse(JSON.parse(item.body))
        .map((fields) => ({
          native_id: fields.id,
          url: `${url}/${fields.id}`,
          title: fields.title,
          fields,
        })),
    emit(record) {
      const fields = thing.parse(record.fields);
      const speaker = nameActor(fields.saidBy ?? 'Nobody Else');
      const { key, title, subfields, opens, doi, about } = fields;
      return {
        page: key === null ? null : { key, title, subfields, opens },
        actors: [speaker],
        statements: key
          ? [
              {
                key: 'it',
                role: 'main',
                label: 'It',
                kind: 'natural',
                language: 'en',
                body: `${title} exists.`,
                identity_text: title,
                lean_name: null,
                context_json: { facts: [{ name: 'Days in its year', value: fields.days }] },
                license_spdx: null,
              },
            ]
          : [],
        positions: key
          ? [
              {
                statement_key: 'it',
                tier: fields.tier,
                value: fields.value,
                original_word: fields.value,
                source_url: record.url,
                asserted_at: null,
                said_by: fields.saidBy && speaker.id,
              },
            ]
          : [],
        claims: doi
          ? [
              {
                key: 'paper',
                kind: 'result',
                title: doi,
                claimed_at: '2020',
                not_shown: null,
                actor_ids: [speaker.id],
                source_url: `https://doi.org/${doi}`,
                about: about ? [{ page: about, effect: 'proves' }] : [],
              },
            ]
          : [],
      };
    },
    shapeOf: () => [],
    guards: { minRecords: 0, maxChangePct: 100, maxGonePct: 100 },
  });
}

let folder: string;
let store: RecordStore;
let day: number;
let one: Thing[];
let two: Thing[];

beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'listed-'));
  store = new RecordStore(folder);
  day = 0;
  one = [{ id: 'a', key: 'planet:a', value: 'open' }];
  two = [];
});
afterEach(() => rm(folder, { recursive: true }));

async function run() {
  day += 1;
  const now = () => new Date(Date.UTC(2027, 0, 1 + day, 6));
  const adapters = [list('one', () => one, true), list('two', () => two, true)];
  const reports = await ingest(adapters, {
    store,
    snapshots: null,
    repoRoot: REPO_ROOT,
    context: () => ({ http: { get: () => Promise.reject(new Error('No site to ask')) } }),
    accept: new Set(['one', 'two']),
    now,
  });
  expect(reports.flatMap(({ problems }) => problems)).toEqual([]);
  const { listed } = await resolve({
    store,
    adapters,
    curation: { featured: [], answers: [] },
    now,
  });
  await linkClaims({ store, adapters, curation: { actors: [], links: [] }, now });
  await derive(store, now());
  const data = await store.readAll();
  const active = data.problems.filter((row) => row.lifecycle === 'active');
  return { listed, data, active, status: data.statement_status[0] };
}

describe('pages that sources ask for', () => {
  it('are shared by the records with one key, and do not change the second time', async () => {
    two = [{ id: 'x', key: 'planet:a', value: 'proved', opens: false }];
    const { data, active } = await run();
    expect(active).toMatchObject([{ title: 'Kepler-1 b' }]);
    expect(data.positions.map((row) => [row.source_id, row.value, row.match_rule])).toEqual([
      ['one', 'open', 'A9'],
      ['two', 'proved', 'A9'],
    ]);
    expect(data.discrepancies).toMatchObject([{ type: 'position_conflict' }]);
    const again = await run();
    expect(again.data.problems).toEqual(data.problems);
    expect(again.data.positions).toEqual(data.positions);
    expect(again.data.statement_versions).toEqual(data.statement_versions);
  });

  it('take new details without a new version of the statement', async () => {
    const before = await run();
    one = [{ id: 'a', key: 'planet:a', value: 'open', days: '9.7' }];
    const { data } = await run();
    expect(data.statement_versions).toHaveLength(1);
    expect(data.statement_versions[0]).toMatchObject({
      id: before.data.statement_versions[0]?.id,
      context_json: { facts: [{ value: '9.7' }] },
    });
  });

  it('keep the number of a page that goes, and bring it back', async () => {
    const [before] = (await run()).active;
    const kept = one;
    one = [];
    await run();
    expect((await run()).active).toEqual([]);
    one = kept;
    expect((await run()).active).toEqual([before]);
  });

  it('are not opened by a record that only adds to one', async () => {
    one = [{ id: 'a', key: 'planet:a', value: 'open', opens: false }];
    const { active, listed } = await run();
    expect(active).toEqual([]);
    expect(listed.heldBack).toEqual({ 'nothing that opens a page': 1 });
  });

  it('wait for their field to open', async () => {
    one = [{ id: 'a', key: 'x:a', value: 'reported', subfields: ['2713'], tier: 'empirical' }];
    const { active, listed } = await run();
    expect(active).toEqual([]);
    expect(listed.heldBack).toEqual({ 'a field that is not open': 1 });
  });

  it('refuse a verdict from another tier', async () => {
    two = [
      { id: 'x', key: 'planet:a', value: 'confirmed', tier: 'empirical', subfields: ['3207'] },
    ];
    await expect(run()).rejects.toThrow('in the formal tier');
  });

  it('name who gives a verdict that a list passes on', async () => {
    one = [{ id: 'a', key: 'planet:a', value: 'proved', saidBy: 'Ada Example' }];
    const { data, status } = await run();
    expect(data.positions).toMatchObject([{ said_by: 'ada-example' }]);
    expect(status?.headline_text).toContain('Listed as settled by Ada Example.');
  });

  it('get the claim of a paper once, however many lists have the paper', async () => {
    const paper = { value: 'open', doi: '10.1/a', about: 'planet:a' };
    one = [
      { id: 'a', key: 'planet:a', value: 'open' },
      { id: '10.1/a', key: null, ...paper },
    ];
    two = [{ id: '10.1/a', key: null, ...paper }];
    const { data, status } = await run();
    expect(data.claims).toHaveLength(1);
    expect(data.claim_statements).toMatchObject([{ effect: 'proves', match_rule: 'A9' }]);
    expect(status?.headline_rule).toMatch(/^H[89]$/);
  });
});

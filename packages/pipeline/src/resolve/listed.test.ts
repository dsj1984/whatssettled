import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type Adapter, defineAdapter, defineManifest, nameActor } from '@whatssettled/adapter-kit';
import { currentPositions, minorProblems } from '@whatssettled/core';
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
  /** The key of its statement, which stays when another source has the page. */
  own: z.string().default('it'),
  value: z.string(),
  title: z.string().default('Kepler-1 b'),
  subfields: z.array(z.string()).default(['2614']),
  tier: z.enum(['formal', 'empirical']).default('formal'),
  opens: z.union([z.boolean(), z.literal('alone')]).default(true),
  also: z.array(z.string()).default([]),
  replaces: z.array(z.string()).default([]),
  saidBy: z.string().nullable().default(null),
  days: z.string().default('9.6'),
  /** How we word its question, when the source has no text of its own. */
  ours: z.string().nullable().default(null),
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
      const { key, own, title, subfields, opens, also, replaces, doi, about } = fields;
      const agrees = { days: Number(fields.days) };
      return {
        page: key === null ? null : { key, title, subfields, opens, also, replaces, agrees },
        actors: [speaker],
        statements: key
          ? [
              {
                key: own,
                role: 'main',
                label: 'It',
                kind: 'natural',
                language: 'en',
                body: fields.ours ?? `${title} exists.`,
                identity_text: title,
                lean_name: null,
                context_json: {
                  facts: [{ name: 'Days in its year', value: fields.days }],
                  ...(fields.ours ? { our_words: true } : {}),
                },
                license_spdx: null,
              },
            ]
          : [],
        positions: key
          ? [
              {
                statement_key: own,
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
/** The name of the first list. */
let first: string;
let one: Thing[];
let two: Thing[];

beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), 'listed-'));
  store = new RecordStore(folder);
  day = 0;
  first = 'one';
  one = [{ id: 'a', key: 'planet:a', value: 'open' }];
  two = [];
});
afterEach(() => rm(folder, { recursive: true }));

async function run(closed?: string) {
  day += 1;
  const now = () => new Date(Date.UTC(2027, 0, 1 + day, 6));
  const adapters = [list(first, () => one, true), list('two', () => two, true)];
  const reports = await ingest(adapters, {
    store,
    snapshots: null,
    repoRoot: REPO_ROOT,
    context: () => ({ http: { get: () => Promise.reject(new Error('No site to ask')) } }),
    accept: new Set([first, 'two']),
    now,
  });
  expect(reports.flatMap(({ problems }) => problems)).toEqual([]);
  const { listed } = await resolve({
    store,
    adapters,
    curation: { featured: [], answers: [] },
    now,
    ...(closed ? { isOpen: (field: string) => field !== closed } : {}),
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

  it('take a better question in our own words without a new version of the statement', async () => {
    one = [{ id: 'a', key: 'planet:a', value: 'open', ours: 'Is it real?' }];
    const before = await run();
    one = [{ id: 'a', key: 'planet:a', value: 'open', ours: 'Is it a planet?' }];
    const { data } = await run();
    expect(data.statement_versions).toMatchObject([
      { id: before.data.statement_versions[0]?.id, body: 'Is it a planet?' },
    ]);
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
    one = [{ id: 'a', key: 'x:a', value: 'reported', subfields: ['1503'], tier: 'empirical' }];
    const { active, listed } = await run('15');
    expect(active).toEqual([]);
    expect(listed.heldBack).toEqual({ 'a field that is not open': 1 });
    expect((await run()).active).toHaveLength(1);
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
    expect(status?.headline_text).toContain('Settled, according to Ada Example.');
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

  describe('for questions that few people know', () => {
    const question = { id: 'q', key: 'mathoverflow:1', value: 'open' } as const;
    const famous = { id: 'x', key: 'planet:x', value: 'open', title: "Tuza's conjecture" } as const;
    beforeEach(() => {
      first = 'mathoverflow';
    });

    it('give way to a problem that they name, whatever the order of the lists', async () => {
      one = [{ ...question, title: "A question on Tuza's conjecture for planar graphs" }];
      expect((await run()).active).toHaveLength(1);
      two = [famous];
      const { active, listed } = await run();
      expect(active.map((row) => row.title)).toEqual([famous.title]);
      expect(listed.heldBack).toEqual({ 'about a problem we list': 1 });
      expect((await run()).active).toEqual(active);
    });

    it('stay when they are about something else', async () => {
      one = [{ ...question, title: 'Can every triangle be cut into ten equal parts?' }];
      two = [famous];
      const { active, data } = await run();
      expect(active).toHaveLength(2);
      const minor = minorProblems(data);
      expect(active.filter((row) => minor.has(row.id))).toMatchObject([{ title: one[0]?.title }]);
    });
  });

  describe('from sources that name a thing differently', () => {
    const other = { id: 'x', key: 'planet:koi-1', value: 'proved', opens: false } as const;
    const shown = (data: Awaited<ReturnType<typeof run>>['data']) =>
      currentPositions(data).map((row) => row.source_id);

    it('are joined when one page fits, by a name on either side', async () => {
      two = [{ ...other, also: ['planet:a'] }];
      expect(shown((await run()).data)).toEqual(['one', 'two']);
      one = [{ id: 'a', key: 'planet:a', value: 'open', also: ['planet:koi-1'] }];
      two = [other];
      expect(shown((await run()).data)).toEqual(['one', 'two']);
    });

    it('get the claims that name the page by either key', async () => {
      two = [
        { ...other, also: ['planet:a'] },
        { id: '10.1/a', key: null, value: 'open', doi: '10.1/a', about: 'planet:koi-1' },
      ];
      const { data } = await run();
      expect(data.claim_statements).toMatchObject([
        { statement_version_id: data.statement_versions[0]?.id, match_rule: 'A9' },
      ]);
    });

    it('stay apart when two pages fit', async () => {
      one = [
        { id: 'a', key: 'planet:a', value: 'open' },
        { id: 'b', key: 'planet:b', value: 'open', title: 'Kepler-2 b' },
      ];
      two = [{ ...other, also: ['planet:a', 'planet:b'] }];
      const { data, listed } = await run();
      expect(shown(data)).toEqual(['one', 'one']);
      expect(listed.heldBack).toEqual({ 'names that fit more than one page': 1 });
    });

    it('stay apart when one source has two records for a page', async () => {
      two = [
        { ...other, also: ['planet:a'] },
        { ...other, id: 'y', key: 'planet:a' },
      ];
      const { data, listed } = await run();
      expect(data.positions).toHaveLength(2);
      expect(listed.heldBack).toEqual({ 'names that fit more than one page': 1 });
    });

    it('stay apart when what they measured differs, even under one key', async () => {
      two = [{ ...other, key: 'planet:a', days: '90', opens: true }];
      const { data, active, listed } = await run();
      expect(active).toHaveLength(1);
      expect(shown(data)).toEqual(['one']);
      expect(listed.heldBack).toEqual({ 'another thing under the same name': 1 });
    });

    it('get one page when they measured exactly the same under unrelated names', async () => {
      const heldWhen = async (days: string) => {
        one = [{ id: 'a', key: 'planet:a', value: 'open', days }];
        two = [{ ...other, key: 'planet:other', days, opens: 'alone' }];
        return (await run()).listed.heldBack;
      };
      expect(await heldWhen('13.6308')).toEqual({ 'the exact measurement of another page': 1 });
      // A round number is no measurement to know something by.
      expect(await heldWhen('500')).toEqual({});
    });

    it('lead from the page that one had to the page they now share', async () => {
      one = [{ id: 'x', key: 'planet:a', own: 'planet:a', value: 'open', title: 'Kepler-1 b' }];
      two = [{ id: 'y', key: 'planet:b', own: 'planet:b', value: 'open', title: 'KOI-1' }];
      const before = (await run()).active;
      const [first, second] = ['Kepler-1 b', 'KOI-1'].map((title) =>
        before.find((row) => row.title === title),
      );
      two = two.map((each) => ({ ...each, key: 'planet:a', opens: 'alone' }));
      const { active, data } = await run();
      expect(active).toMatchObject([{ id: first?.id }]);
      const old = data.problems.find((row) => row.id === second?.id);
      expect(old).toMatchObject({ lifecycle: 'merged', successor_id: first?.id });
      expect(data.statements.map((row) => row.lifecycle).toSorted()).toEqual(['active', 'merged']);
      two = two.map((each) => ({ ...each, key: 'planet:b', opens: true }));
      expect((await run()).active).toHaveLength(2);
    });

    it('lead from a page that is gone to the one that replaces it', async () => {
      one = [{ id: 'x', key: 'planet:a', own: 'planet:a', value: 'open', title: 'Kepler-1 b' }];
      two = [{ id: 'y', key: 'planet:b', own: 'planet:b', value: 'open', title: 'KOI-1' }];
      const before = (await run()).active;
      const [first, second] = ['Kepler-1 b', 'KOI-1'].map((title) =>
        before.find((row) => row.title === title),
      );
      one = one.map((each) => ({ ...each, replaces: ['planet:b'] }));
      // A page that a record still opens stays.
      expect((await run()).active).toHaveLength(2);
      two = [];
      // Only a record absent twice in a row is gone.
      await run();
      const { active, data } = await run();
      expect(active).toMatchObject([{ id: first?.id }]);
      const old = data.problems.find((row) => row.id === second?.id);
      expect(old).toMatchObject({ lifecycle: 'merged', successor_id: first?.id });
    });

    it('keep the number of a page that only one of them had', async () => {
      const kept = one;
      one = [];
      two = [{ ...other, also: ['planet:a'], opens: 'alone', title: 'KOI-1' }];
      const [before] = (await run()).active;
      expect(before?.title).toBe('KOI-1');
      one = kept;
      const { active, data } = await run();
      expect(active).toMatchObject([{ id: before?.id, title: 'Kepler-1 b' }]);
      // Readers can still search for the name it had.
      expect(data.aliases).toMatchObject([{ problem_id: before?.id, alias: 'KOI-1' }]);
      expect((await run()).active).toEqual(active);
    });
  });

  describe('two lists with the same question', () => {
    const QUESTION = 'Does sleeping longer make people remember more?';
    const asks = (id: string, more: Partial<Thing> = {}): Thing => ({
      id,
      key: `planet:${id}`,
      value: 'open',
      title: QUESTION,
      ...more,
    });

    it('get one page from the start, and only one number', async () => {
      one = [asks('x')];
      two = [asks('y', { title: 'Does sleeping longer make people remember more' })];
      const { active, data, listed } = await run();
      expect(active).toMatchObject([{ title: QUESTION }]);
      expect(data.problems).toHaveLength(1);
      expect(currentPositions(data).map((row) => row.source_id)).toHaveLength(2);
      expect(listed.joined).toEqual([['planet:x', 'planet:y']]);
    });

    it('join when both have a page already, and the newer address leads to the older', async () => {
      two = [asks('y')];
      one = [];
      const [older] = (await run()).active;
      one = [asks('x', { title: 'Something else' })];
      const newer = (await run()).active.find((row) => row.id !== older?.id);
      one = [asks('x')];
      const { active, data } = await run();
      expect(active).toMatchObject([{ id: older?.id }]);
      expect(data.problems.find((row) => row.id === newer?.id)).toMatchObject({
        lifecycle: 'merged',
        successor_id: older?.id,
      });
      expect((await run()).active).toEqual(active);
    });

    it('stay apart when one source knows two things of that name', async () => {
      one = [asks('x'), asks('z')];
      two = [asks('y')];
      expect((await run()).active).toHaveLength(3);
    });

    it('stay apart when their measurements differ', async () => {
      one = [asks('x', { days: '5' })];
      two = [asks('y', { days: '50' })];
      expect((await run()).active).toHaveLength(2);
    });
  });
});

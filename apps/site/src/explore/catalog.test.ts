import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { evidenceFile } from '../lib/evidence.ts';
import {
  catalogEntries,
  everything,
  familyGroups,
  fieldCounts,
  fieldGroups,
  offeredIn,
  statusGroups,
  withGroups,
} from '../lib/lists.ts';
import { allShares, areaShares, ringFile } from '../lib/settled-share.ts';
import { STATUS_GROUPS } from '../lib/status-groups.ts';
import { states } from '../lib/testing.ts';
import { buildCatalogFiles, type CatalogEntry } from './build.ts';
import { Catalog } from './catalog.ts';
import { COLUMNS, STATUS_WORDS, unpackColumns } from './files.ts';
import { EVERYTHING, type ExploreState, PAGE_SIZE, parseState } from './state.ts';

const fields = fieldCounts(states).map(({ count, ...field }) => field);

function serve(files: ReadonlyMap<string, string | Uint8Array>): Promise<Catalog> {
  return Catalog.open(async (path) => {
    const file = files.get(path);
    return new Response(file as BodyInit | undefined, { status: file === undefined ? 404 : 200 });
  });
}

it('keeps every status there is room for', () => {
  const [entry] = catalogEntries(states, fields);
  if (!entry) throw new Error('The fixtures have no problem');
  const all = Array.from({ length: 32 * STATUS_WORDS }, (_, i) => i);
  const entries = all.map((i) => ({ ...entry, row: { ...entry.row, statuses: [i] } }));
  const files = [...buildCatalogFiles(entries, fields)];
  const packed = files.find(([path]) => path.endsWith(COLUMNS))?.[1] as Uint8Array;
  const { buffer } = Uint8Array.from(gunzipSync(packed));
  const { statuses } = unpackColumns(buffer, entries.length);
  expect(
    all.map((i) => ((statuses[STATUS_WORDS * i + (i >> 5)] ?? 0) & (1 << (i & 31))) !== 0),
  ).toEqual(all.map(() => true));
  expect(STATUS_GROUPS.length).toBeLessThanOrEqual(all.length);
});

const entries = catalogEntries(states, fields);
const catalog = await serve(
  buildCatalogFiles(entries, fields, ringFile(states), evidenceFile(states)),
);
const view = (change: Partial<ExploreState>) => catalog.explore({ ...EVERYTHING, ...change });
const find = async (q: string) => (await view({ q })).rows.map((row) => row.id);

describe('search', () => {
  it.each([
    ['bsd', 'P7'],
    ['BSD', 'P7'],
    ['weakbsd', 'P7'],
    ['WeierstrassCurve.Affine.Rat.weakBSD', 'P7'],
    ['p3', 'P3'],
    ['navier stokes', 'P5'],
    ['jacobian', 'P6'],
  ])('puts the exact name %j first', async (query, id) => {
    expect((await find(query))[0]).toBe(id);
  });

  it('finds a title from the start of its last word', async () => {
    expect((await find('birch and swin'))[0]).toBe('P7');
  });

  it('finds a merged problem by its old number and title, and shows the one that stayed', async () => {
    for (const q of ['P904', 'p904', 'Example: a duplicate of the problem above']) {
      expect(await find(q)).toEqual(['P903']);
    }
  });

  it('finds a problem by who claimed or checked it', async () => {
    expect(await find('sutherland')).toContain('P7');
  });

  it('finds a paper by the name that a study of it uses', async () => {
    expect(await find('awe effect')).toEqual(['P942']);
  });

  it('needs every word', async () => {
    expect(await find('birch zzzz')).toEqual([]);
    expect(await find('zzzz')).toEqual([]);
  });

  it('survives words that name object members', async () => {
    expect(await find('constructor')).toEqual([]);
    expect(await find('__proto__')).toEqual([]);
  });
});

describe('a search that finds nothing', () => {
  it('offers what shares its telling words, and says that it is not a match', async () => {
    const asked = await view({ q: 'Why does the birch and swinnerton zzzz conjecture hold' });
    expect(asked).toMatchObject({ isNear: true });
    expect(asked.rows[0]?.id).toBe('P7');
  });

  it('offers nothing for one shared word of many, and names the word', async () => {
    const asked = await view({ q: 'does birch cause zzzz qqqq' });
    expect(asked).toMatchObject({ isNear: true, total: 0 });
    expect(asked.words.map(({ word }) => word)).toEqual(['birch']);
    const alone = await view({ q: 'birch' });
    expect(alone).toMatchObject({ isNear: false, total: asked.words[0]?.total });
  });
});

describe('a question', () => {
  it('finds what it is about, without the words that only ask', async () => {
    const asked = await view({ q: 'why does the riemann hypothesis' });
    expect(asked).toMatchObject({ isNear: false });
    expect(asked.total).toBe((await view({ q: 'riemann hypothesis' })).total);
    expect(asked.total).toBeGreaterThan(0);
  });
});

describe('many pages of one kind', () => {
  const [base] = entries;
  if (!base) throw new Error('The fixtures have no problem');
  const entry = (n: number, title: string, series: number): CatalogEntry => ({
    ...base,
    row: { ...base.row, id: `P${n}`, title },
    names: [title],
    about: '',
    text: '',
    series,
  });
  const large = serve(
    buildCatalogFiles(
      [
        entry(1, 'Waves in general', 0),
        ...Array.from({ length: 60 }, (_, i) => entry(i + 2, `Waves seen ${i}`, 1)),
        entry(99, 'Waves and tides', 0),
      ],
      fields,
    ),
  );

  it('fold behind the first few, and open in full', async () => {
    const all = await (await large).explore({ ...EVERYTHING, q: 'waves' });
    expect(all).toMatchObject({ total: 62, pages: 1 });
    expect(all.rows.map((row) => row.id)).toEqual(['P1', 'P99', 'P2', 'P3', 'P4']);
    expect(all.folds).toEqual([{ after: 4, slug: 'detections', total: 60 }]);
    const only = await (await large).explore({ ...EVERYTHING, q: 'waves', kind: 'detections' });
    expect(only).toMatchObject({ total: 60, pages: 2, folds: [] });
    expect(only.kind).toBe('Gravitational wave detections');
    const unknown = await (await large).explore({ ...EVERYTHING, kind: 'unheard-of' });
    expect(unknown).toMatchObject({ kind: undefined });
  });

  it('stay as they are when a search is about them', async () => {
    const seen = await (await large).explore({ ...EVERYTHING, q: 'waves seen' });
    expect(seen).toMatchObject({ total: 60, folds: [] });
  });
});

// The build and the browser filter with different code, so hold one to the other.
describe('filters', () => {
  const groups = [
    everything(states),
    ...fieldGroups(states),
    ...familyGroups(states),
    ...statusGroups(states),
    ...withGroups(states),
  ];
  it.each(groups.map((g) => [g.path, g] as const))('%s matches its page', async (_, group) => {
    const { total, rows, fields, emptyStatuses } = await view(group.filter);
    expect(offeredIn(states, group)).toEqual({ fields, empty: emptyStatuses });
    expect(total).toBe(group.problems.length);
    expect(rows.map((row) => row.id)).toEqual(group.problems.slice(0, PAGE_SIZE).map((p) => p.id));
  });

  it('combine, and count fields without their own filter', async () => {
    const status = 'open';
    const all = await view({ status });
    const field = all.fields.find((f) => f.parent !== null && f.count > 0);
    const both = await view({ status, field: field?.id ?? '' });
    expect(both.total).toBe(field?.count);
    expect(both.fields).toEqual(all.fields);
    expect(both.emptyStatuses.has(status)).toBe(false);
  });

  it('still say what a yes-or-no filter means beside a field', async () => {
    const both = await view({ field: 'mathematics', with: ['good-for-ai'] });
    expect(both.heading.name).toBe('Problems');
    expect(both.heading.text).toMatch(/^Open problems where a computer can check/);
  });

  it('sort by name with numbers as numbers', async () => {
    const titles = (await view({ sort: 'name' })).rows.map((row) => row.title);
    const { compare } = new Intl.Collator('en', { numeric: true });
    expect(titles).toEqual(titles.toSorted(compare));
  });
});

describe('a very large word list', () => {
  const entries = Array.from(
    { length: 60_000 },
    (_, n): CatalogEntry => ({
      row: {
        id: `P${n}`,
        path: `/p/P${n}`,
        title: `${n % 2 ? 'Prime' : 'Primitive'} ${n}`,
        question: null,
        statuses: [10],
        state: { icon: 'open', text: 'Open', note: null },
        disagreement: null,
        fields: [],
        by: null,
        area: null,
        science: null,
        alsoCalled: [],
      },
      names: [`P${n}`],
      about: '',
      text: 'private',
      fields: [0],
      having: 0,
      series: 0,
      changedAt: null,
    }),
  );
  it('is split, and still finds everything', async () => {
    const large = await serve(buildCatalogFiles(entries, fields.slice(0, 1)));
    expect(large.meta.split).toContain('pr');
    expect((await large.search('prime')).rows).toHaveLength(30_000);
    expect((await large.search('primi')).rows).toHaveLength(30_000);
    expect(Array.from((await large.search('prime 4321')).rows)).toEqual([4321]);
    expect(Array.from((await large.search('P59999')).rows)).toEqual([59_999]);
    expect((await large.search('pr')).rows).toHaveLength(60_000);
  });
});

describe('the parts of a ring', () => {
  const ids = new Set(fields.map(({ id }) => id));
  const open = (href: string) =>
    catalog.explore(parseState(new URL(href, 'https://site.invalid'), ids));
  const shares = [
    ...areaShares(states).map((share) => ({ name: share.area, share })),
    ...allShares(states).areas.flatMap(({ shares }) =>
      shares.map((share) => ({ name: share.name, share })),
    ),
  ];

  it.each(shares)('$name opens as many problems as it counts', async ({ share }) => {
    expect(share.parts.reduce((sum, { count }) => sum + count, 0)).toBe(
      (await open(share.href)).total,
    );
    for (const { count, href } of share.parts) {
      expect(href === null).toBe(count === 0);
      if (href) expect((await open(href)).total).toBe(count);
    }
    const rest = share.parts.find(({ part }) => part === 'rest')?.count ?? 0;
    expect((await open(share.settledHref)).total).toBe((await open(share.href)).total - rest);
  });

  it('are named after their place', async () => {
    const { heading, ring } = await view({ ring: 'open.math' });
    expect([heading.name, ring]).toEqual(Array(2).fill('Mathematics and Computing: Not settled'));
    const inField = await view({ ring: 'open', field: 'mathematics' });
    expect([inField.heading.name, inField.ring]).toEqual([
      'Mathematics: Not settled',
      'Not settled',
    ]);
  });

  it('are ignored when they do not exist', async () => {
    for (const ring of ['x', 'constructor', '.math']) {
      expect((await view({ ring })).total).toBe((await view({})).total);
    }
  });
});

describe('the groups of /evidence', () => {
  it('open as a list with a name, and combine with a field', async () => {
    const all = await view({ evidence: 'retracted' });
    expect(all.heading.name).toBe('Retracted findings');
    expect(all.total).toBeGreaterThan(0);
    const [field] = all.fields.filter(({ count }) => count > 0);
    if (!field) throw new Error('No field has a retracted finding');
    const some = await view({ evidence: 'retracted', field: field.id });
    expect(some).toMatchObject({ total: field.count, evidence: 'Retracted findings' });
  });

  it('are ignored when they do not exist', async () => {
    const { total } = await view({});
    expect(await view({ evidence: 'constructor' })).toMatchObject({ total, evidence: undefined });
  });
});

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { type Adapter, emitFacts, parseCsv, readItem } from '@whatssettled/adapter-kit';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { loadAdapters } from '../adapters.ts';
import type { Entry } from './entries.ts';
import { joinByOtherNames } from './joins.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..');
const FIXTURE = path.join(import.meta.dirname, 'fixtures/golden-planets');
const read = (name: string) => readFile(path.join(FIXTURE, name), 'utf8');

/**
 * Drawn at random from both catalogs by where the star is in the sky (within 30 arcseconds)
 * and the length of the planet's year (within 1%), and never by name. 60 of the 100 have
 * different names. The files also hold every other planet in those places, and some that are
 * easy to mix up. No astronomer has checked them.
 */
const pairs = z
  .array(
    z.strictObject({
      nasa: z.string(),
      exoplanet_eu: z.string(),
      arcsec: z.number().max(30),
      days: z.tuple([z.number(), z.number()]),
    }),
  )
  .parse(JSON.parse(await read('pairs.golden.json')));

const SOURCES = ['nasa-exoplanets', 'exoplanet-eu'] as const;
type Place = readonly [number, number];

/** Apart in the sky, in arcseconds. Good for small distances. */
function apart([a, b]: Place, [c, d]: Place): number {
  const across = ((a - c + 540) % 360) - 180;
  return Math.hypot(across * Math.cos((b * Math.PI) / 180), b - d) * 3600;
}

const placeOf = new Map<string, Place>();
let groups: string[][];

beforeAll(async () => {
  const adapters: Adapter[] = await loadAdapters(REPO_ROOT);
  // The archive's reader wants its second page as well, which has none of these planets.
  const removed = await readFile(
    path.join(REPO_ROOT, 'packages/adapters/nasa-exoplanets/fixtures/removed.html.txt'),
    'utf8',
  );
  const entries: Entry[] = [];
  for (const sourceId of SOURCES) {
    const adapter = adapters.find((each) => each.manifest.id === sourceId);
    if (!adapter) throw new Error(`There is no ${sourceId}`);
    const body = await read(`${sourceId}.csv`);
    for (const row of parseCsv(body)) {
      const name = `${sourceId} ${row.pl_name ?? row.name}`;
      if (row.ra) placeOf.set(name, [Number(row.ra), Number(row.dec)]);
    }
    for (const record of readItem(adapter, {
      name: 'planets.csv',
      url: 'https://example.org/planets.csv',
      body,
      context: { removed },
    })) {
      const facts = emitFacts(adapter, record);
      // Joining reads the ID, the source and the facts, and no more of an entry.
      entries.push({ id: `${sourceId} ${record.native_id}`, sourceId, facts } as Entry);
    }
  }
  groups = joinByOtherNames(entries).groups.map((group) => group.map((entry) => entry.id));
});

const pageOf = (id: string) => groups.find((group) => group.includes(id)) ?? [];

describe('100 real pairs of a planet in two catalogs', () => {
  it('puts nearly all of them on one page', () => {
    expect(pairs).toHaveLength(100);
    const apartNow = pairs.filter(
      ({ nasa, exoplanet_eu }) =>
        !pageOf(`nasa-exoplanets ${nasa}`).includes(`exoplanet-eu ${exoplanet_eu}`),
    );
    expect(apartNow.map(({ nasa }) => nasa).sort()).toEqual([
      // The catalogs give the planets of these stars each other's letters.
      'HD 148164 c',
      'K2-352 b',
      'K2-352 d',
      'K2-368 c',
      // `TOI-654.01` and `TOI-654 b` have no name in common.
      'TOI-5388.01',
      'TOI-654.01',
    ]);
  });

  it('never puts one of them on the page of another planet', () => {
    const wrong = pairs.filter(({ nasa, exoplanet_eu }) => {
      const page = pageOf(`nasa-exoplanets ${nasa}`);
      return page.length > 1 && !page.includes(`exoplanet-eu ${exoplanet_eu}`);
    });
    expect(wrong).toEqual([]);
  });

  it('has no page with two places in the sky, or two planets of one catalog', () => {
    for (const group of groups) {
      expect(new Set(group.map((id) => id.split(' ')[0])).size).toBe(group.length);
      const [one, two] = group.map((id) => placeOf.get(id));
      if (one && two) expect(apart(one, two), group.join(' and ')).toBeLessThan(60);
    }
  });
});

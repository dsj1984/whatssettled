import { shortHash } from '@whatssettled/core';
import type { Catalog } from '../explore/catalog.ts';
import { draw } from '../explore/draw.ts';
import { RING_PARTS } from '../explore/files.ts';
import { EVERYTHING, hrefOf, PAGE_SIZE, parseState } from '../explore/state.ts';
import { AREA_NAMES } from '../lib/area-names.ts';
import type { SiteIndex } from '../lib/dataset.ts';
import { evidenceParts } from '../lib/evidence.ts';
import { fieldGroups } from '../lib/lists.ts';
import { fieldShares } from '../lib/settled-share.ts';
import { buildPacks, packsFor } from '../packs/build.ts';
import { FILLED_LISTS, type FilledList, LISTS_META, type ListsMeta } from './stored.ts';

/** Pages of one list. Scripts reach the rest. */
export const MOST_PAGES = 10;

/** The addresses of all such lists that a page links to, and every ring part of all and of an area. */
export function filledAddresses(index: SiteIndex): string[] {
  const places = ['', ...Object.keys(AREA_NAMES).map((area) => `.${area}`)];
  const rings = Object.keys(RING_PARTS).flatMap((part) =>
    places.map((place) => hrefOf({ ...EVERYTHING, ring: part + place })),
  );
  const evidence = evidenceParts(index).flatMap(({ groups }) => groups.map(({ href }) => href));
  const inFields = fieldGroups(index).flatMap(({ filter }) => {
    const { own, collections } = fieldShares(index, filter.field ?? '');
    const shares = [...(own ? [own] : []), ...collections];
    return [
      ...shares.flatMap(({ href, settledHref, parts }) => [
        href,
        settledHref,
        ...parts.map((part) => part.href),
      ]),
      ...['open', 'settled'].map((ring) => hrefOf({ ...EVERYTHING, ...filter, ring })),
    ];
  });
  // A list without a query is a file already.
  return [...new Set([...rings, ...evidence, ...inFields])].filter((href) =>
    href?.includes('?'),
  ) as string[];
}

/** Every file. `catalog` is the one that browsers will read, so both give the same lists. */
export async function buildFilledLists(
  index: SiteIndex,
  catalog: Catalog,
): Promise<[path: string, content: string | Uint8Array][]> {
  const fields = catalog.meta.fields.map(({ id }) => id);
  const known = new Set(fields);
  const lists = new Map<string, FilledList>();
  for (const address of filledAddresses(index)) {
    const state = parseState(new URL(address, 'https://site.invalid'), known);
    const result = await catalog.explore(state);
    const { places, pages } = result;
    for (let page = 1; page <= Math.min(pages, MOST_PAGES); page++) {
      const start = (page - 1) * PAGE_SIZE;
      const rows = await catalog.rows(Array.from(places).slice(start, start + PAGE_SIZE));
      lists.set(hrefOf({ ...state, page }), draw(state, { ...result, page, rows }));
    }
  }
  const keys = [...lists.keys()];
  const listOf = (key: string) => lists.get(key);
  const packs = packsFor(keys, listOf);
  const files = [...buildPacks(FILLED_LISTS, packs, keys, listOf)];
  const build = shortHash(JSON.stringify([files.map(([, content]) => shortHash(content)), fields]));
  const meta: ListsMeta = { build, packs, fields };
  return [...files, [LISTS_META, JSON.stringify(meta)]];
}

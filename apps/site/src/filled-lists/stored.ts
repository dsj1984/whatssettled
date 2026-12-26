import type { Drawn } from '../explore/draw.ts';

// Lists behind a query that work without scripts: the parts of the rings, the collections, and the
// groups of /evidence. The build draws them, and the Worker puts them into the page. Both sides
// are deployed together.

/** Below the site root. The packs are in this folder, by the address of each page. */
export const FILLED_LISTS = '/data/lists';
export const LISTS_META = `${FILLED_LISTS}/meta.json`;

export interface ListsMeta {
  /** Changes when any list does. */
  build: string;
  packs: number;
  /** Every field, to read an address with. */
  fields: string[];
}

export type FilledList = Drawn;

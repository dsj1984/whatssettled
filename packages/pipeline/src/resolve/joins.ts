import type { PageInput } from '@whatssettled/adapter-kit';
import type { Entry } from './entries.ts';

/** Two measurements of one thing can differ, but hardly by more than this factor. */
const MAX_FACTOR = 1.5;

const pageOf = (entry: Entry): PageInput => {
  const { page } = entry.facts;
  if (!page) throw new Error(`${entry.id} asks for no page`);
  return page;
};

/** Whether each value that both give is about the same. */
export function isLikely(a: Entry, b: Entry): boolean {
  const theirs = pageOf(b).agrees;
  return Object.entries(pageOf(a).agrees).every(([name, value]) => {
    const other = theirs[name];
    return other === undefined || Math.max(value / other, other / value) <= MAX_FACTOR;
  });
}

/** An exact value has a fraction and this many digits. 500 days can be many a planet's year. */
const MIN_DIGITS = 5;
const SAME = 1e-5;

/** Whether both give the same exact value, which two different things hardly ever share. */
function isSameMeasurement(a: Entry, b: Entry): boolean {
  const theirs = pageOf(b).agrees;
  return Object.entries(pageOf(a).agrees).some(([name, value]) => {
    const other = theirs[name];
    const digits = String(value).replace(/^[0.]+|\./g, '').length;
    const isExact = !Number.isInteger(value) && digits >= MIN_DIGITS;
    return isExact && other !== undefined && Math.abs(value / other - 1) <= SAME;
  });
}

export const add = <T>(map: Map<string, T[]>, key: string, value: T) => {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
};

export interface Joined {
  /** The records of each page. One that opens it comes first. */
  readonly groups: readonly (readonly Entry[])[];
  /** Records whose other names lead to more than one page, or to one that is taken. */
  readonly unclear: readonly Entry[];
  /** Records with the name of a page and measurements that do not fit it. */
  readonly contradicted: readonly Entry[];
  /** Records without a page of their own name that measure exactly what one page does. */
  readonly repeated: readonly Entry[];
}

/**
 * Puts the records about one thing together. The same key does it, whatever the source.
 * Failing that, a record that opens no page of its own goes by its other names to the one
 * page that fits. A doubt keeps a record off a page: a missing one does less harm than
 * the verdict on something else.
 */
export function joinByOtherNames(entries: readonly Entry[]): Joined {
  const byKey = new Map<string, Entry[]>();
  for (const entry of entries) add(byKey, pageOf(entry).key, entry);

  const contradicted: Entry[] = [];
  const pages = new Map<string, Entry[]>();
  /** Records without a page yet. */
  const loose: Entry[] = [];
  for (const [key, group] of byKey) {
    // The first in the order of the sources' names, so that the title does not move about.
    const opener = group.find((entry) => pageOf(entry).opens === true);
    if (!opener) {
      loose.push(...group);
      continue;
    }
    const others = group.filter((entry) => entry !== opener);
    pages.set(key, [opener, ...others.filter((entry) => isLikely(opener, entry))]);
    contradicted.push(...others.filter((entry) => !isLikely(opener, entry)));
  }

  /** Pages by the other names that their records give. */
  const otherNames = new Map<string, string[]>();
  for (const [key, group] of pages) {
    for (const name of new Set(group.flatMap((entry) => pageOf(entry).also))) {
      add(otherNames, name, key);
    }
  }
  const unclear: Entry[] = [];
  const repeated: Entry[] = [];
  const alone = new Map<string, Entry[]>();
  const wanting = new Map<string, Entry[]>();
  for (const entry of loose) {
    const { key, also } = pageOf(entry);
    const fits = new Set(
      [key, ...also].flatMap((name) => (pages.has(name) ? name : (otherNames.get(name) ?? []))),
    );
    const [page] = fits;
    if (page === undefined) add(alone, key, entry);
    else if (fits.size > 1) unclear.push(entry);
    else add(wanting, page, entry);
  }
  for (const [key, group] of wanting) {
    const members = pages.get(key) ?? [];
    const [opener] = members;
    if (!opener) continue;
    const likely = group.filter((entry) => isLikely(opener, entry));
    contradicted.push(...group.filter((entry) => !likely.includes(entry)));
    // A source lists a thing once, so a second record of it is about something else.
    const sources = [...members, ...likely].map((entry) => entry.sourceId);
    for (const entry of likely) {
      const isOnly = sources.filter((source) => source === entry.sourceId).length === 1;
      (isOnly ? members : unclear).push(entry);
    }
  }
  const openers = [...pages.values()].flatMap(([opener]) => opener ?? []);
  const measured = openers.filter((entry) => Object.keys(pageOf(entry).agrees).length > 0);
  for (const [key, group] of alone) {
    const first = group.find((entry) => pageOf(entry).opens) ?? group[0];
    if (!first) continue;
    // Most likely the same thing under a name that neither source knows the other by.
    if (pageOf(first).opens && measured.some((entry) => isSameMeasurement(first, entry))) {
      repeated.push(...group);
      continue;
    }
    const rest = group.filter((entry) => entry !== first);
    pages.set(key, [first, ...rest.filter((entry) => isLikely(first, entry))]);
    contradicted.push(...rest.filter((entry) => !isLikely(first, entry)));
  }
  return { groups: [...pages.values()], unclear, contradicted, repeated };
}

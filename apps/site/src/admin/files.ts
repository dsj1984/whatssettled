import {
  type HealthState,
  NEEDS,
  PAGE_TYPES,
  PARTS,
  type PageHealth,
  type PageType,
  type Part,
  stateOf,
} from '../lib/page-health.ts';

// The record of page health, shared by the build that writes it, the Worker that guards it and
// the browser that reads it. Everything below /admin goes through src/admin/serve.ts first.

export const HEALTH_META = '/admin/health.json';
/** Raise the number when the layout of `HealthColumns` changes. */
export const HEALTH_COLUMNS = '/admin/health-2.gz';
/** What the deploy adds to HISTORY. */
export const HEALTH_TODAY = '/admin/today.json';
/** Read from the bucket. */
export const HISTORY = '/admin/history.json';
/** Its key in the bucket. No public address leads to keys that start with `admin/`. */
export const HISTORY_KEY = 'admin/page-health.json';

/** What one page has, in 8 bits: one for each of PARTS, then these two. */
const MEDICAL = 1 << 6;
const OUTDATED = 1 << 7;

export interface HealthColumns {
  /** Days since 1970 when the page last changed. */
  updated: Uint16Array;
  /** The same for the source on it that was read longest ago. 0 when no source is read. */
  checked: Uint16Array;
  /** The day when the problem got its page. */
  added: Uint16Array;
  /** Place in `HealthMeta.sources` plus one, or 0. */
  source: Uint16Array;
  /** Place in `HealthMeta.fields` plus one, or 0. */
  field: Uint8Array;
  /** Place in PAGE_TYPES. */
  type: Uint8Array;
  flags: Uint8Array;
}

export interface HealthMeta {
  /** The folder of the catalog whose order the columns follow. */
  catalog: string;
  total: number;
  as_of: string;
  sources: { id: string; name: string }[];
  fields: { id: string; name: string }[];
}

const DAY_MS = 86_400_000;
export const toDay = (at: string | undefined): number =>
  at ? Math.floor(Date.parse(at) / DAY_MS) : 0;
export const fromDay = (day: number): string => new Date(day * DAY_MS).toISOString();

export function flagsOf({ has, isMedical, isOutdated }: PageHealth): number {
  const parts = PARTS.reduce(
    (bits, { part }, i) => (has.includes(part) ? bits | (1 << i) : bits),
    0,
  );
  return parts | (isMedical ? MEDICAL : 0) | (isOutdated ? OUTDATED : 0);
}

export interface Read {
  type: PageType;
  has: Part[];
  isMedical: boolean;
  isOutdated: boolean;
  state: HealthState;
}

function readFlags(type: PageType, flags: number): Read {
  const has = PARTS.flatMap(({ part }, i) => (flags & (1 << i) ? [part] : []));
  const isOutdated = (flags & OUTDATED) !== 0;
  const health = { type, has, isOutdated };
  return { ...health, isMedical: (flags & MEDICAL) !== 0, state: stateOf(health) };
}

/** Few combinations exist, so 184,000 pages share a few dozen of these. */
export function reader({ type, flags }: Pick<HealthColumns, 'type' | 'flags'>) {
  const known = new Map<number, Read>();
  return (row: number): Read => {
    const place = type[row] ?? 0;
    const bits = flags[row] ?? 0;
    const key = place * 256 + bits;
    let read = known.get(key);
    if (!read) {
      read = readFlags(PAGE_TYPES[place]?.type ?? 'question', bits);
      known.set(key, read);
    }
    return read;
  };
}

/** The wide columns come first, so each one starts at a multiple of its width. */
export function packHealth(c: HealthColumns): Uint8Array {
  const parts = [c.updated, c.checked, c.added, c.source, c.field, c.type, c.flags];
  const bytes = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0));
  let at = 0;
  for (const part of parts) {
    bytes.set(new Uint8Array(part.buffer, part.byteOffset, part.byteLength), at);
    at += part.byteLength;
  }
  return bytes;
}

export function unpackHealth(buffer: ArrayBuffer, total: number): HealthColumns {
  const wide = (place: number) => new Uint16Array(buffer, place * 2 * total, total);
  const narrow = (place: number) => new Uint8Array(buffer, (8 + place) * total, total);
  return {
    updated: wide(0),
    checked: wide(1),
    added: wide(2),
    source: wide(3),
    field: narrow(0),
    type: narrow(1),
    flags: narrow(2),
  };
}

/** One line for each day since the first problem came, also for the days that brought none. */
export interface AddedDay {
  /** Days since 1970. */
  day: number;
  added: number;
  /** All problems at the end of the day. */
  total: number;
}

/** `field` is a place in `HealthMeta.fields` plus one. Without it, all fields count. `until` is a day. */
export function addedByDay(
  { added, field: fields }: Pick<HealthColumns, 'added' | 'field'>,
  until: number,
  field = 0,
): AddedDay[] {
  const byDay = new Map<number, number>();
  added.forEach((day, row) => {
    if (field === 0 || fields[row] === field) byDay.set(day, (byDay.get(day) ?? 0) + 1);
  });
  if (byDay.size === 0) return [];
  const first = Math.min(...byDay.keys());
  const last = Math.max(until, ...byDay.keys());
  let total = 0;
  return Array.from({ length: last - first + 1 }, (_, i) => {
    const count = byDay.get(first + i) ?? 0;
    total += count;
    return { day: first + i, added: count, total };
  });
}

export interface Tally {
  pages: number;
  complete: number;
  partial: number;
  bare: number;
  /** Not complete, and about health, genes or the brain. */
  medical: number;
  parts: Record<Part, number>;
}

export function emptyTally(): Tally {
  const parts = Object.fromEntries(PARTS.map(({ part }) => [part, 0])) as Record<Part, number>;
  return { pages: 0, complete: 0, partial: 0, bare: 0, medical: 0, parts };
}

export function addTo(tally: Tally, { has, isMedical, state }: Read): void {
  tally.pages += 1;
  tally[state] += 1;
  if (isMedical && state !== 'complete') tally.medical += 1;
  for (const part of has) tally.parts[part] += 1;
}

export type Tallies = Record<PageType, Tally>;

export function talliesOf(columns: HealthColumns): Tallies {
  const tallies = Object.fromEntries(PAGE_TYPES.map(({ type }) => [type, emptyTally()])) as Tallies;
  const read = reader(columns);
  for (let row = 0; row < columns.type.length; row++) {
    const health = read(row);
    addTo(tallies[health.type], health);
  }
  return tallies;
}

/** One line of the history: how the pages stood at the last deploy of a day. */
export interface HealthDay {
  date: string;
  tallies: Tallies;
}

/** One line for each day, oldest first. The last deploy of a day replaces the earlier ones. */
export function withDay(history: readonly HealthDay[], today: HealthDay): HealthDay[] {
  return [...history.filter(({ date }) => date !== today.date), today].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

export const needs = (type: PageType, part: Part): boolean => NEEDS[type].includes(part);

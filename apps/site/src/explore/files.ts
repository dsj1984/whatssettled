import { normalizeAlias } from '@whatssettled/core/text';
import type { AreaSlug } from '../lib/area-names.ts';

// The catalog is a set of files that lets a browser search and filter every
// problem without a server. This module is the format, shared by the code that
// writes it (build.ts) and the code that reads it (catalog.ts). See ADR 0009.

/** Names the newest catalog. Every other file is in a folder named after its content. */
export const CATALOG = '/data/catalog/latest.json';

/**
 * Raise the number when the layout of `Columns` changes. A page that was open during
 * a deploy then finds nothing to read, and does not read the new layout as the old one.
 */
export const COLUMNS = 'columns-4.gz';

/** Problems in one file of rows. */
export const ROWS_PER_FILE = 64;

export interface CatalogMeta {
  /** The folder of the other files. */
  base: string;
  total: number;
  fields: { id: string; name: string; parent: string | null; area: AreaSlug | null }[];
  /** What each status means, by its slug, and each family, by `group/` and its slug. */
  notes: Record<string, string>;
  exactFiles: number;
  /** Two-letter starts with so many words that they are split by the third letter. */
  split: string[];
}

/**
 * Word to problems: those with it in the title, then those with it in another name or the
 * question, then those with it anywhere else.
 */
export type WordFile = Record<string, number[][]>;
/** A byte for each problem: how many words its title has, and the bit ONE_OF_MANY. */
export const TITLES = 'titles.gz';
/** Set for an entry of a large collection, such as a planet. */
export const ONE_OF_MANY = 128;
/** Whole name, number or identifier to problems. */
export type ExactFile = Record<string, number[]>;

/** The part of a ring that each problem belongs to. */
export interface RingFile {
  /**
   * One digit for each problem of the catalog: 0 for not settled, 1 for previously settled, 2 for
   * settled in the longer period, and 3 for the shorter one too.
   */
  codes: string;
  /** The longer period and the shorter one, in words. */
  periods: { text: string; before: string }[];
}

/** The groups of /evidence by their slugs. `rows` are places in the catalog, as gaps. */
export type EvidenceFile = Record<string, { name: string; text: string; rows: number[] }>;

/** The numbers of a part. A name that ends in 90 means the shorter period. */
export const RING_PARTS: Readonly<Record<string, string>> = {
  all: '0123',
  open: '0',
  settled: '123',
  earlier: '1',
  recent: '23',
  earlier90: '12',
  recent90: '3',
};

/** Numbers of 32 bits that hold the statuses of one problem. */
export const STATUS_WORDS = 2;

/** The statuses, by their places in STATUS_GROUPS, as bits. */
export function statusBits(places: Iterable<number>): Uint32Array {
  const bits = new Uint32Array(STATUS_WORDS);
  for (const place of places) {
    const word = place >> 5;
    if (word >= STATUS_WORDS) throw new Error(`No room for status ${place}`);
    // Reading the number back makes it positive again.
    bits[word] = (bits[word] ?? 0) | (1 << (place & 31));
  }
  return bits;
}

/** One entry per problem in each column, in the order "Suggested". */
export interface Columns {
  /** One bit for each of STATUS_GROUPS, in STATUS_WORDS numbers for each problem. */
  statuses: Uint32Array;
  /** One bit for each of WITH_GROUPS. */
  having: Uint8Array;
  /** Place in SERIES plus one, or 0 for a page that is not one of many. */
  series: Uint8Array;
  /** Days since 1970 of the last status change, or 0. */
  changed: Uint16Array;
  /** Place in the order "Name". */
  byName: Int32Array;
  /** Where the fields of each problem start in `fields`. One entry more than problems. */
  fieldStart: Uint32Array;
  /** Places in `CatalogMeta.fields`, with the fields above each one. */
  fields: Uint16Array;
}

/** Slowly rising numbers become small ones, which compress well. */
export function toGaps(numbers: ArrayLike<number>): number[] {
  return Array.from(numbers, (n, i) => n - (i > 0 ? (numbers[i - 1] ?? 0) : 0));
}

function fromGaps<T extends Int32Array | Uint32Array>(gaps: T): T {
  for (let i = 1; i < gaps.length; i++) gaps[i] = (gaps[i] ?? 0) + (gaps[i - 1] ?? 0);
  return gaps;
}

/** The wide columns come first, so each one starts at a multiple of its width. */
export function packColumns(c: Columns): Uint8Array {
  const parts = [
    Int32Array.from(toGaps(c.byName)),
    Uint32Array.from(toGaps(c.fieldStart)),
    c.statuses,
    c.changed,
    c.fields,
    c.having,
    c.series,
  ];
  const bytes = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0));
  let at = 0;
  for (const part of parts) {
    bytes.set(new Uint8Array(part.buffer, part.byteOffset, part.byteLength), at);
    at += part.byteLength;
  }
  return bytes;
}

export function unpackColumns(buffer: ArrayBuffer, total: number): Columns {
  let at = 0;
  const take = (bytes: number) => {
    at += bytes;
    return at - bytes;
  };
  const byName = fromGaps(new Int32Array(buffer, take(4 * total), total));
  const fieldStart = fromGaps(new Uint32Array(buffer, take(4 * (total + 1)), total + 1));
  const statuses = new Uint32Array(buffer, take(4 * STATUS_WORDS * total), STATUS_WORDS * total);
  const changed = new Uint16Array(buffer, take(2 * total), total);
  const fieldTotal = fieldStart[total] ?? 0;
  const fields = new Uint16Array(buffer, take(2 * fieldTotal), fieldTotal);
  const having = new Uint8Array(buffer, take(total), total);
  const series = new Uint8Array(buffer, take(total), total);
  return { statuses, having, series, changed, byName, fieldStart, fields };
}

/** Too common to tell problems apart. */
const SKIPPED = new Set(
  // The last one is left of "Alzheimer's".
  'a an and are as at by for from in is it of on or that the to with s'.split(' '),
);
export const isSkipped = (word: string): boolean => SKIPPED.has(word);

export function wordsOf(text: string): string[] {
  const words = normalizeAlias(text).split(' ').filter(Boolean);
  const kept = words.filter((word) => !isSkipped(word));
  return kept.length > 0 ? kept : words;
}

/** File names must be safe on every system, and words can have letters of any script. */
export function wordFile(word: string, split: ReadonlySet<string>): string {
  const letters = [...word];
  const start = letters.slice(0, 2).join('');
  const name = split.has(start) ? letters.slice(0, 3) : [start];
  return Array.from(name.join(''), (c) =>
    /[a-z0-9]/.test(c) ? c : `-${c.codePointAt(0)?.toString(16)}`,
  ).join('');
}

export function exactFile(name: string, files: number): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) {
    hash = Math.imul(hash ^ name.charCodeAt(i), 0x01000193);
  }
  return (hash >>> 0) % files;
}

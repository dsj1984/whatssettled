import { gzipSync } from 'node:zlib';
import { compareText, normalizeAlias, shortHash } from '@whatssettled/core';
import { FAMILY_NOTES, STATUS_KINDS } from '../lib/status-kinds.ts';
import {
  CATALOG,
  type CatalogMeta,
  COLUMNS,
  type EvidenceFile,
  type ExactFile,
  exactFile,
  ONE_OF_MANY,
  packColumns,
  type RingFile,
  ROWS_PER_FILE,
  statusBits,
  TITLES,
  toGaps,
  type WordFile,
  wordFile,
  wordsOf,
} from './files.ts';
import { isFoldable } from './series.ts';
import type { Row } from './view.ts';

/** Everything the catalog holds about one problem. */
export interface CatalogEntry {
  row: Row;
  /** Whole names, numbers and identifiers, as a reader might type them. */
  names: string[];
  /** Its question and the names of its parts, in the words of a reader. */
  about: string;
  /** Anything else worth finding it by. */
  text: string;
  /** Places in the list of fields, with the fields above each one. */
  fields: number[];
  /** One bit for each of WITH_GROUPS. */
  having: number;
  /** Its place in SERIES plus one, or 0. */
  series: number;
  /** When its status last changed. */
  changedAt: string | null;
}

/** A file of words above this many characters is split by the third letter. */
const LARGE_WORD_FILE = 200_000;
const NAMES_PER_FILE = 2000;
const DAY_MS = 86_400_000;
/** Of the problem, or of one that was merged into it. */
export const OUR_ID = /^P[1-9]\d*$/;

function buildWords(entries: readonly CatalogEntry[]): Map<string, number[][]> {
  const words = new Map<string, number[][]>();
  entries.forEach(({ row, names, about, text }, n) => {
    // An ID is found as a whole name. As a word it would add one entry for each problem.
    const others = names.filter((name) => !OUR_ID.test(name)).join(' ');
    const seen = new Set<string>();
    [row.title, `${others} ${about}`, text].forEach((part, place) => {
      for (const word of wordsOf(part)) {
        // The best place it has is the one that counts.
        if (seen.has(word)) continue;
        seen.add(word);
        const found = words.get(word) ?? [[], [], []];
        found[place]?.push(n);
        words.set(word, found);
      }
    });
  });
  return words;
}

function wordFiles(entries: readonly CatalogEntry[]) {
  const words = [...buildWords(entries)].sort(([a], [b]) => compareText(a, b));
  const packed = words.map(([word, lists]): [string, number[][]] => [word, lists.map(toGaps)]);
  const sizes = new Map<string, number>();
  for (const [word, lists] of packed) {
    const start = [...word].slice(0, 2).join('');
    sizes.set(start, (sizes.get(start) ?? 0) + JSON.stringify(lists).length + word.length);
  }
  const split = [...sizes].filter(([, size]) => size > LARGE_WORD_FILE).map(([start]) => start);
  const files = new Map<string, WordFile>();
  for (const [word, lists] of packed) {
    const name = wordFile(word, new Set(split));
    const file = files.get(name) ?? (Object.create(null) as WordFile);
    file[word] = lists;
    files.set(name, file);
  }
  return { files, split };
}

function exactFiles(entries: readonly CatalogEntry[]): ExactFile[] {
  const total = entries.reduce((sum, entry) => sum + entry.names.length, 0);
  const files = Array.from(
    { length: Math.ceil(total / NAMES_PER_FILE) || 1 },
    () => Object.create(null) as ExactFile,
  );
  entries.forEach(({ names }, n) => {
    for (const name of new Set(names.map(normalizeAlias))) {
      const file = files[exactFile(name, files.length)];
      if (file && name) file[name] = [...(file[name] ?? []), n];
    }
  });
  return files;
}

/** Every file of the catalog, by its address. The entries are in the order "Suggested". */
export function buildCatalogFiles(
  entries: readonly CatalogEntry[],
  fields: CatalogMeta['fields'],
  rings?: RingFile,
  evidence?: EvidenceFile,
): Map<string, string | Uint8Array> {
  const files = new Map<string, string | Uint8Array>();
  for (let n = 0; n * ROWS_PER_FILE < entries.length; n++) {
    const rows = entries.slice(n * ROWS_PER_FILE, (n + 1) * ROWS_PER_FILE).map((e) => e.row);
    files.set(`rows/${n}.json`, JSON.stringify(rows));
  }
  const words = wordFiles(entries);
  files.set('words.json', JSON.stringify([...words.files.keys()]));
  for (const [name, file] of words.files) files.set(`words/${name}.json`, JSON.stringify(file));
  const titles = entries.map(({ row, series }) => {
    const length = Math.min(ONE_OF_MANY - 1, new Set(wordsOf(row.title)).size);
    return length + (isFoldable(series) ? ONE_OF_MANY : 0);
  });
  files.set(TITLES, gzipSync(Uint8Array.from(titles), { level: 9 }));
  const exact = exactFiles(entries);
  exact.forEach((file, i) => {
    files.set(`exact/${i}.json`, JSON.stringify(file));
  });

  if (rings) files.set('rings.json', JSON.stringify(rings));
  if (evidence) files.set('evidence.json', JSON.stringify(evidence));

  const { compare } = new Intl.Collator('en', { numeric: true });
  const byName = new Int32Array(entries.length);
  entries
    .map(({ row }, n) => ({ title: row.title, n }))
    .sort((a, b) => compare(a.title, b.title) || a.n - b.n)
    .forEach(({ n }, place) => {
      byName[n] = place;
    });
  const fieldStart = new Uint32Array(entries.length + 1);
  entries.forEach((entry, n) => {
    fieldStart[n + 1] = (fieldStart[n] ?? 0) + entry.fields.length;
  });
  const columns = packColumns({
    statuses: Uint32Array.from(entries.flatMap(({ row }) => [...statusBits(row.statuses)])),
    having: Uint8Array.from(entries, (entry) => entry.having),
    series: Uint8Array.from(entries, (entry) => entry.series),
    changed: Uint16Array.from(entries, ({ changedAt }) =>
      changedAt ? Math.floor(Date.parse(changedAt) / DAY_MS) : 0,
    ),
    byName,
    fieldStart,
    fields: Uint16Array.from(entries.flatMap((entry) => entry.fields)),
  });
  // Cloudflare compresses text on the way out, but not this.
  files.set(COLUMNS, gzipSync(columns, { level: 9 }));

  // A folder of its own for each content: a page that is open during a deploy never
  // mixes two catalogs, and the browser can keep the files for good.
  const contents = [...files].map(([name, file]) => [
    name,
    shortHash(typeof file === 'string' ? file : Buffer.from(file).toString('base64')),
  ]);
  const base = `/data/catalog/${shortHash(JSON.stringify([contents, fields]))}`;
  const meta: CatalogMeta = {
    base,
    total: entries.length,
    fields,
    notes: Object.fromEntries([
      ...Object.entries(STATUS_KINDS).map(([slug, { note }]) => [slug, note]),
      ...Object.entries(FAMILY_NOTES).map(([slug, note]) => [`group/${slug}`, note]),
    ]),
    exactFiles: exact.length,
    split: words.split,
  };
  return new Map<string, string | Uint8Array>([
    [CATALOG, JSON.stringify(meta)],
    ...[...files].map(([name, file]): [string, string | Uint8Array] => [`${base}/${name}`, file]),
  ]);
}

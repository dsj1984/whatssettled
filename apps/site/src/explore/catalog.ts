import { normalizeAlias } from '@whatssettled/core/text';
import { AREA_NAMES, type AreaSlug } from '../lib/area-names.ts';
import { STATUS_FAMILIES, STATUS_GROUPS, WITH_GROUPS } from '../lib/status-groups.ts';
import {
  CATALOG,
  type CatalogMeta,
  COLUMNS,
  type Columns,
  type EvidenceFile,
  type ExactFile,
  exactFile,
  RING_PARTS,
  type RingFile,
  ROWS_PER_FILE,
  STATUS_WORDS,
  statusBits,
  unpackColumns,
  type WordFile,
  wordFile,
  wordsOf,
} from './files.ts';
import type { Folded } from './searching.ts';
import { SERIES } from './series.ts';
import { type ExploreState, hrefOf, PAGE_SIZE } from './state.ts';
import { type FieldCount, type Row, resultsFor } from './view.ts';

export interface ExploreResult {
  total: number;
  rows: Row[];
  /** The places of all of them, on every page. */
  places: ArrayLike<number>;
  page: number;
  pages: number;
  /** How many match in each field, with every other filter on. */
  fields: FieldCount[];
  /** Statuses that would show nothing beside the other filters. */
  emptyStatuses: Set<string>;
  heading: { name: string; text: string };
  /** Kinds of pages folded into one line, each behind a place in `rows`. */
  folds: Folded['folds'];
  /** Nothing has every word, so `rows` holds what shares the most telling ones. */
  isNear: boolean;
  /** The words of such a search that something does have. */
  words: { word: string; total: number }[];
  /** The name of the chosen part of a ring. */
  ring: string | undefined;
  /** The name of the chosen collection. */
  kind: string | undefined;
  /** The name of the chosen group of /evidence. */
  evidence: string | undefined;
}

/** The title of a list and the line below it. */
function headingOf(state: ExploreState, { fields, notes }: CatalogMeta) {
  if (state.q) return { name: resultsFor(state.q), text: '' };
  const group =
    STATUS_GROUPS.find((g) => g.slug === state.status) ??
    STATUS_FAMILIES.find((f) => f.slug === state.group);
  const names = [
    fields.find((f) => f.id === state.field)?.name,
    group?.name,
    ...WITH_GROUPS.filter((g) => state.with.includes(g.slug)).map((g) => g.name),
  ].filter((name) => name !== undefined);
  const having = WITH_GROUPS.findLast((g) => state.with.includes(g.slug));
  // Two filters make no good title. The chips below name them.
  if (names.length > 1) return { name: 'Problems', text: having ? `${having.note}.` : '' };
  const text = (group && notes[state.group ? `group/${group.slug}` : group.slug]) ?? having?.note;
  return { name: names[0] ?? 'All problems', text: text ? `${text}.` : '' };
}

/** Only searches need it, so lists do not load it. */
const searching = () => import('./searching.ts');

type Fetch = (path: string) => Promise<Response>;

/** Searches and filters all problems, from files. Reads only the files a question needs. */
export class Catalog {
  readonly meta: CatalogMeta;
  readonly #fetch: Fetch;
  readonly #kept = new Map<string, Promise<unknown>>();
  readonly #split: ReadonlySet<string>;

  private constructor(meta: CatalogMeta, fetcher: Fetch) {
    this.meta = meta;
    this.#fetch = fetcher;
    this.#split = new Set(meta.split);
  }

  static async open(fetcher: Fetch = (path) => fetch(path)): Promise<Catalog> {
    const response = await fetcher(CATALOG);
    if (!response.ok) throw new Error(`The catalog is missing: ${response.status}`);
    return new Catalog((await response.json()) as CatalogMeta, fetcher);
  }

  #keep<T>(name: string, read: (response: Response) => Promise<T>): Promise<T> {
    let file = this.#kept.get(name) as Promise<T> | undefined;
    if (!file) {
      file = this.#fetch(`${this.meta.base}/${name}`).then((response) => {
        if (!response.ok) throw new Error(`${name} is missing: ${response.status}`);
        return read(response);
      });
      this.#kept.set(name, file);
      // A failed read must not stay.
      file.catch(() => this.#kept.delete(name));
    }
    return file;
  }

  #json<T>(name: string): Promise<T> {
    return this.#keep(name, (response) => response.json() as Promise<T>);
  }

  #columns(): Promise<Columns> {
    return this.#keep(COLUMNS, async (response) => {
      const stream = response.body?.pipeThrough(new DecompressionStream('gzip'));
      return unpackColumns(await new Response(stream).arrayBuffer(), this.meta.total);
    });
  }

  /** 2 where the title has the word, 1 where something else has it. */
  async #withWord(word: string, last: boolean): Promise<Uint8Array> {
    const found = new Uint8Array(this.meta.total);
    // "primes" also finds "prime".
    const stem = /^\D{4,}s$/.test(word) ? word.slice(0, -1) : word;
    const files = await this.#wordFiles(wordFile(stem, this.#split), last && [...stem].length < 3);
    // While the last word is being typed, its start is enough. A number is meant exactly.
    const fits = (token: string) =>
      token === word ||
      token === stem ||
      token === `${stem}s` ||
      (last && !/^\d+$/.test(stem) && token.startsWith(stem));
    for (const [token, lists] of files.flatMap((file) => Object.entries(file))) {
      if (!fits(token)) continue;
      lists.forEach((gaps, i) => {
        let row = 0;
        for (const gap of gaps) {
          row += gap;
          found[row] = Math.max(found[row] ?? 0, 2 - i);
        }
      });
    }
    return found;
  }

  /**
   * A list says which files exist, so a word nobody uses is an answer and not a
   * failed request. The start of a word can lie in several.
   */
  async #wordFiles(name: string, start: boolean): Promise<WordFile[]> {
    const names = await this.#json<string[]>('words.json');
    const wanted = names.filter((other) => other === name || (start && other.startsWith(name)));
    return Promise.all(wanted.map((other) => this.#json<WordFile>(`words/${other}.json`)));
  }

  /** Matching problems, best first: a whole name, then all words in the title, then the rest. */
  async search(query: string): Promise<Int32Array> {
    const found = await this.#withAll(query, wordsOf(normalizeAlias(query)));
    if (found.length > 0) return found;
    // "Why do we sleep" is about sleep, but a name that has those words comes first.
    const telling = (await searching()).tellingWords(query);
    return telling.length > 0 ? this.#withAll(query, telling, false) : found;
  }

  async #withAll(query: string, wanted: readonly string[], typing = true): Promise<Int32Array> {
    const name = normalizeAlias(query);
    if (!name) return new Int32Array();
    const words = [...new Set(wanted)];
    const [exact, ...found] = await Promise.all([
      this.#json<ExactFile>(`exact/${exactFile(name, this.meta.exactFiles)}.json`),
      ...words.map((word, i) => this.#withWord(word, typing && i === words.length - 1)),
    ]);
    const tiers: number[][] = [Object.hasOwn(exact, name) ? (exact[name] ?? []) : [], [], []];
    const first = new Set(tiers[0]);
    for (let row = 0; row < this.meta.total; row++) {
      let worst = 2;
      for (const matches of found) worst = Math.min(worst, matches[row] ?? 0);
      if (worst > 0 && !first.has(row)) tiers[3 - worst]?.push(row);
    }
    return Int32Array.from(tiers.flat());
  }

  /** For a search without a match: what shares its most telling words, best first. */
  async closest(query: string) {
    const { closest } = await searching();
    return closest(query, this.meta.total, (word) => this.#withWord(word, false));
  }

  /** The rows of these problems, in the same order. */
  async rows(numbers: ArrayLike<number>): Promise<Row[]> {
    return Promise.all(
      Array.from(numbers, async (n) => {
        const file = await this.#json<Row[]>(`rows/${Math.floor(n / ROWS_PER_FILE)}.json`);
        const row = file[n % ROWS_PER_FILE];
        if (!row) throw new Error(`Problem ${n} is missing from its file`);
        return row;
      }),
    );
  }

  /** The rings of a field are drawn in its own page, so take them from there. */
  async rings(state: ExploreState, id: string): Promise<Node[]> {
    const path = hrefOf(state);
    if (!state.field || state.page > 1 || !path.startsWith('/browse/field/')) return [];
    try {
      const response = await fetch(path);
      if (!response.ok) return [];
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      return [...(page.getElementById(id)?.childNodes ?? [])];
    } catch {
      // The list is still useful without them.
      return [];
    }
  }

  /** The problems behind a part of a ring, and what to call them. */
  async #ring(state: ExploreState) {
    const [part = '', area] = state.ring?.split('.') ?? [];
    const wanted = Object.hasOwn(RING_PARTS, part) && RING_PARTS[part];
    if (!wanted) return null;
    const { codes, periods } = await this.#json<RingFile>('rings.json');
    const period = periods[part.endsWith('90') ? 1 : 0];
    const [words, text] = part.startsWith('recent')
      ? ['Recently settled', `Settled ${period?.text}.`]
      : part.startsWith('earlier')
        ? ['Previously settled', `Settled ${period?.before}, or without a date.`]
        : [{ open: 'Not settled', settled: 'Settled' }[part] ?? '', ''];
    const inArea = Object.hasOwn(AREA_NAMES, area ?? '') && AREA_NAMES[area as AreaSlug];
    const field = this.meta.fields.find(({ id }) => id === state.field)?.name;
    const named = (place: string | false | undefined) => [place, words].filter(Boolean).join(': ');
    return {
      has: (row: number) => wanted.includes(codes[row] ?? ''),
      area,
      name: named(inArea || field) || 'All problems',
      // The field has a chip of its own.
      chip: named(inArea),
      text,
    };
  }

  /** The problems of a group of /evidence, and what to call them. */
  async #evidence({ evidence }: ExploreState) {
    if (!evidence) return null;
    const groups = await this.#json<EvidenceFile>('evidence.json');
    const group = Object.hasOwn(groups, evidence) && groups[evidence];
    if (!group) return null;
    let row = 0;
    const rows = new Set(
      group.rows.map((gap) => {
        row += gap;
        return row;
      }),
    );
    return { name: group.name, text: group.text, has: (n: number) => rows.has(n) };
  }

  async explore(state: ExploreState): Promise<ExploreResult> {
    const { total, fields } = this.meta;
    const [columns, ring, evidence, matches] = await Promise.all([
      this.#columns(),
      this.#ring(state),
      this.#evidence(state),
      state.q ? this.search(state.q) : Int32Array.from({ length: total }, (_, i) => i),
    ]);
    const search = state.q ? await searching() : null;
    const near = search && matches.length === 0 ? await this.closest(state.q) : null;
    const candidates = near ? near.rows : matches;
    const kind = SERIES.findIndex(({ slug }) => slug === state.kind) + 1;
    const kindName = SERIES[kind - 1]?.name;
    const { statuses, having, series, changed, byName, fieldStart } = columns;
    const chosen = state.status
      ? [state.status]
      : (STATUS_FAMILIES.find((f) => f.slug === state.group)?.groups ?? []);
    const mask = statusBits(STATUS_GROUPS.flatMap((g, i) => (chosen.includes(g.slug) ? [i] : [])));
    const wanted = WITH_GROUPS.reduce(
      (bits, g, i) => (state.with.includes(g.slug) ? bits | (1 << i) : bits),
      0,
    );
    const field = state.field ? fields.findIndex((f) => f.id === state.field) : -1;

    const perField = new Uint32Array(fields.length);
    const seenStatuses = new Uint32Array(STATUS_WORDS);
    const shown = candidates.filter((row) => {
      if (((having[row] ?? 0) & wanted) !== wanted) return false;
      if (ring && !ring.has(row)) return false;
      if (evidence && !evidence.has(row)) return false;
      if (kind > 0 && series[row] !== kind) return false;
      const own = columns.fields.subarray(fieldStart[row], fieldStart[row + 1]);
      if (ring?.area && !own.some((f) => fields[f]?.area === ring.area)) return false;
      const inField = field < 0 || own.includes(field);
      let inStatus = chosen.length === 0;
      for (let word = 0; word < STATUS_WORDS; word++) {
        const bits = statuses[row * STATUS_WORDS + word] ?? 0;
        if ((bits & (mask[word] ?? 0)) !== 0) inStatus = true;
        if (inField) seenStatuses[word] = (seenStatuses[word] ?? 0) | bits;
      }
      if (inStatus) for (const f of own) perField[f] = (perField[f] ?? 0) + 1;
      return inField && inStatus;
    });
    if (state.sort === 'name') shown.sort((a, b) => (byName[a] ?? 0) - (byName[b] ?? 0));
    if (state.sort === 'changed') {
      shown.sort((a, b) => (changed[b] ?? 0) - (changed[a] ?? 0) || a - b);
    }

    // Another order is a wish to see everything in it.
    const isFolding = kind === 0 && !near && state.sort === 'suggested';
    const { rows, folds } =
      search && isFolding ? search.foldSeries(shown, series) : { rows: shown, folds: [] };
    const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    const page = Math.min(state.page, pages);
    const start = (page - 1) * PAGE_SIZE;
    return {
      total: shown.length,
      rows: await this.rows(rows.slice(start, start + PAGE_SIZE)),
      places: rows,
      folds: folds
        .map((fold) => ({ ...fold, after: fold.after - start }))
        .filter(({ after }) => after >= 0 && after < PAGE_SIZE),
      isNear: near !== null,
      words: near?.words ?? [],
      page,
      pages,
      heading: (!state.q && (ring ?? evidence)) || headingOf(state, this.meta),
      ring: ring?.chip,
      evidence: evidence?.name,
      kind: kindName && `${kindName.charAt(0).toUpperCase()}${kindName.slice(1)}`,
      fields: fields.map((f, i) => ({ ...f, count: perField[i] ?? 0 })),
      emptyStatuses: new Set(
        STATUS_GROUPS.filter((_, i) => ((seenStatuses[i >> 5] ?? 0) & (1 << (i & 31))) === 0).map(
          (g) => g.slug,
        ),
      ),
    };
  }
}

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
  isSkipped,
  RING_PARTS,
  type RingFile,
  ROWS_PER_FILE,
  STATUS_WORDS,
  statusBits,
  TITLES,
  unpackColumns,
  type WordFile,
  wordFile,
} from './files.ts';
import type { Folded, Ranked } from './searching.ts';
import { SERIES } from './series.ts';
import { type ExploreState, hrefOf, PAGE_SIZE, resultsFor } from './state.ts';
import type { FieldCount, Row } from './view.ts';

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
  /** What statuses and their families mean. */
  notes: CatalogMeta['notes'];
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

/** Only searches need these, so lists do not load them. */
const searching = () => import('./searching.ts');
const language = () => import('./language.ts');

/** Another form of a word, such as "recovery" for "recovering". */
const SAME_STEM = 0.9;
/** A word that only starts like the one being typed. */
const SAME_START = 0.8;

function unzipped(response: Response): Promise<ArrayBuffer> {
  const stream = response.body?.pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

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
      return unpackColumns(await unzipped(response), this.meta.total);
    });
  }

  /** A byte about the title of each problem. */
  #titles(): Promise<Uint8Array> {
    return this.#keep(TITLES, async (response) => new Uint8Array(await unzipped(response)));
  }

  /** How well each problem matches the word: best in the title, and as it was typed. */
  async #withWord(word: string, isTyping: boolean): Promise<Float32Array> {
    const { PLACES } = await searching();
    const { stemOf } = await language();
    const best = new Float32Array(this.meta.total);
    const stem = stemOf(word);
    const files = await Promise.all(
      // British and American spellings can lie in two files.
      [...new Set([word, stem].map((part) => wordFile(part, this.#split)))].map((name) =>
        this.#wordFiles(name, isTyping && [...word].length < 3),
      ),
    );
    // While the last word is being typed, its start is enough. A number is meant exactly.
    const starts = isTyping && !/^\d+$/.test(word);
    const fit = (token: string) => {
      if (token === word) return 1;
      if (stemOf(token) === stem) return SAME_STEM;
      return starts && token.startsWith(word) ? SAME_START : 0;
    };
    const tokens = files.flat().flatMap((file) => Object.entries(file));
    // Once the word is whole, others that start like it mean something else.
    const isWhole = tokens.some(([token]) => fit(token) >= SAME_STEM);
    for (const [token, lists] of tokens) {
      const fits = fit(token);
      const value = fits === SAME_START && isWhole ? SAME_START / 4 : fits;
      if (value === 0) continue;
      lists.forEach((gaps, place) => {
        let row = 0;
        for (const gap of gaps) {
          row += gap;
          best[row] = Math.max(best[row] ?? 0, value * (PLACES[place] ?? 0));
        }
      });
    }
    return best;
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

  /**
   * Matching problems, best first: a whole name, then by how much of the search each one has and
   * where. When nothing has all of it, the closest ones.
   */
  async search(query: string): Promise<Ranked> {
    const name = normalizeAlias(query);
    if (!name) return { rows: new Int32Array(), isNear: false, words: [] };
    const { rank } = await searching();
    const { subjectOf } = await language();
    const subject = subjectOf(name.split(' '), isSkipped);
    const [named, about, ranked] = await Promise.all([
      this.#named(name),
      subject === name ? [] : this.#named(subject),
      rank(query, {
        total: this.meta.total,
        withWord: (word, isTyping) => this.#withWord(word, isTyping),
        titles: () => this.#titles(),
      }),
    ]);
    const first = new Set([...named, ...about]);
    if (first.size === 0) return ranked;
    const others = ranked.isNear ? [] : [...ranked.rows].filter((row) => !first.has(row));
    return { rows: Int32Array.from([...first, ...others]), isNear: false, words: [] };
  }

  /** The problems with exactly this name. */
  async #named(name: string): Promise<readonly number[]> {
    if (!name) return [];
    const file = await this.#json<ExactFile>(`exact/${exactFile(name, this.meta.exactFiles)}.json`);
    return Object.hasOwn(file, name) ? (file[name] ?? []) : [];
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
    const [columns, ring, evidence, found] = await Promise.all([
      this.#columns(),
      this.#ring(state),
      this.#evidence(state),
      state.q ? this.search(state.q) : null,
    ]);
    const search = state.q ? await searching() : null;
    const near = found?.isNear ? found : null;
    const candidates = found?.rows ?? Int32Array.from({ length: total }, (_, i) => i);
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
      notes: this.meta.notes,
      emptyStatuses: new Set(
        STATUS_GROUPS.filter((_, i) => ((seenStatuses[i >> 5] ?? 0) & (1 << (i & 31))) === 0).map(
          (g) => g.slug,
        ),
      ),
    };
  }
}

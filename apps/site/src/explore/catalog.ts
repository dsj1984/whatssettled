import { normalizeAlias } from '@whatssettled/core/text';
import { STATUS_FAMILIES, STATUS_GROUPS, WITH_GROUPS } from '../lib/status-groups.ts';
import {
  CATALOG,
  type CatalogMeta,
  COLUMNS,
  type Columns,
  type ExactFile,
  exactFile,
  ROWS_PER_FILE,
  unpackColumns,
  type WordFile,
  wordFile,
  wordsOf,
} from './files.ts';
import { type ExploreState, hrefOf, PAGE_SIZE } from './state.ts';
import type { FieldCount, Row } from './view.ts';

export interface ExploreResult {
  total: number;
  rows: Row[];
  page: number;
  pages: number;
  /** How many match in each field, with every other filter on. */
  fields: FieldCount[];
  /** Statuses that would show nothing beside the other filters. */
  emptyStatuses: Set<string>;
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
    const name = normalizeAlias(query);
    if (!name) return new Int32Array();
    const words = [...new Set(wordsOf(name))];
    const [exact, ...found] = await Promise.all([
      this.#json<ExactFile>(`exact/${exactFile(name, this.meta.exactFiles)}.json`),
      ...words.map((word, i) => this.#withWord(word, i === words.length - 1)),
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

  async explore(state: ExploreState): Promise<ExploreResult> {
    const { total, fields } = this.meta;
    const [columns, candidates] = await Promise.all([
      this.#columns(),
      state.q ? this.search(state.q) : Int32Array.from({ length: total }, (_, i) => i),
    ]);
    const { statuses, having, changed, byName, fieldStart } = columns;
    const chosen = state.status
      ? [state.status]
      : (STATUS_FAMILIES.find((f) => f.slug === state.group)?.groups ?? []);
    const mask = STATUS_GROUPS.reduce(
      (bits, g, i) => (chosen.includes(g.slug) ? bits | (1 << i) : bits),
      0,
    );
    const wanted = WITH_GROUPS.reduce(
      (bits, g, i) => (state.with.includes(g.slug) ? bits | (1 << i) : bits),
      0,
    );
    const field = state.field ? fields.findIndex((f) => f.id === state.field) : -1;

    const perField = new Uint32Array(fields.length);
    let seenStatuses = 0;
    const shown = candidates.filter((row) => {
      if (((having[row] ?? 0) & wanted) !== wanted) return false;
      const own = columns.fields.subarray(fieldStart[row], fieldStart[row + 1]);
      const inField = field < 0 || own.includes(field);
      const inStatus = mask === 0 || ((statuses[row] ?? 0) & mask) !== 0;
      if (inField) seenStatuses |= statuses[row] ?? 0;
      if (inStatus) for (const f of own) perField[f] = (perField[f] ?? 0) + 1;
      return inField && inStatus;
    });
    if (state.sort === 'name') shown.sort((a, b) => (byName[a] ?? 0) - (byName[b] ?? 0));
    if (state.sort === 'changed') {
      shown.sort((a, b) => (changed[b] ?? 0) - (changed[a] ?? 0) || a - b);
    }

    const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
    const page = Math.min(state.page, pages);
    return {
      total: shown.length,
      rows: await this.rows(shown.subarray((page - 1) * PAGE_SIZE, page * PAGE_SIZE)),
      page,
      pages,
      fields: fields.map((f, i) => ({ ...f, count: perField[i] ?? 0 })),
      emptyStatuses: new Set(
        STATUS_GROUPS.filter((_, i) => (seenStatuses & (1 << i)) === 0).map((g) => g.slug),
      ),
    };
  }
}

import { type Assets, readAsset, readFromPack } from '../packs/read.ts';
import type { ProblemOut } from './contract.ts';
import { bitsFile, ROWS_PER_FILE, rowsFile, select } from './lists.ts';
import type { PageRequest } from './pages.ts';
import { refKey } from './refs.ts';
import { API_FILES, type LongLists, type Meta, type ShortLists, type Target } from './stored.ts';

/** What a request filters a list by. A null filter was not given. */
export type Filters = Readonly<Record<string, string | null>>;

/** Where answers come from. A database would replace this and nothing else. See ADR 0005. */
export interface Repository {
  meta(): Promise<Meta>;
  /** Everything a canonical identifier could stand for. */
  targets(canonical: string): Promise<Target[]>;
  problem(id: string): Promise<ProblemOut>;
  list<K extends keyof ShortLists>(name: K): Promise<ShortLists[K]>;
  /** One page of a long list, which can hold fewer entries than asked for. */
  page<K extends keyof LongLists>(
    name: K,
    filters: Filters,
    request: PageRequest,
  ): Promise<{ items: LongLists[K][]; total: number; next_cursor: string | null }>;
}

/** Identifiers decide first, then the same in another case, and names only after both. */
function pick(targets: readonly Target[], canonical: string): Target[] {
  const exact = targets.filter((target) => target.text === canonical);
  if (exact.length > 0) return exact;
  const lower = canonical.toLowerCase();
  const sameLetters = targets.filter((target) => target.text?.toLowerCase() === lower);
  return sameLetters.length > 0 ? sameLetters : targets.filter((target) => target.text === null);
}

/** Reads the files that were deployed with the Worker. */
export class AssetRepository implements Repository {
  readonly #assets: Assets;
  /** Files used by many requests. They cannot change while this version of the Worker runs. */
  readonly #kept = new Map<string, Promise<unknown>>();

  constructor(assets: Assets) {
    this.#assets = assets;
  }

  async #read<T>(name: string): Promise<T> {
    return (await readAsset(this.#assets, `${API_FILES}/${name}`)).json() as Promise<T>;
  }

  async #fromPack<T>(name: keyof Meta['packs'], key: string): Promise<T | null> {
    const { packs } = await this.meta();
    return readFromPack<T>(this.#assets, `${API_FILES}/${name}`, packs[name], key);
  }

  #keep<T>(name: string): Promise<T> {
    let file = this.#kept.get(name) as Promise<T> | undefined;
    if (!file) {
      file = this.#read<T>(name);
      this.#kept.set(name, file);
      // A failed read must not stay.
      file.catch(() => this.#kept.delete(name));
    }
    return file;
  }

  meta(): Promise<Meta> {
    return this.#keep('meta.json');
  }

  list<K extends keyof ShortLists>(name: K): Promise<ShortLists[K]> {
    return this.#keep(`${name}.json`);
  }

  async page<K extends keyof LongLists>(name: K, filters: Filters, request: PageRequest) {
    const list = (await this.meta()).lists[name];
    const given = Object.entries(filters).flatMap(([filter, value]) =>
      value === null ? [] : [bitsFile(name, filter, list.filters[filter]?.indexOf(value) ?? -1)],
    );
    const bits = await Promise.all(
      given.map(async (file) => {
        const response = await readAsset(this.#assets, `${API_FILES}/${file}`);
        return new Uint8Array(await response.arrayBuffer());
      }),
    );
    const { rows, total, next } = select(list, bits, request.start, request.limit);
    const files = [...new Set(rows.map((row) => Math.floor(row / ROWS_PER_FILE)))];
    const read = new Map(
      await Promise.all(
        files.map(
          async (file) => [file, await this.#read<LongLists[K][]>(rowsFile(name, file))] as const,
        ),
      ),
    );
    const items = rows.flatMap(
      (row) => read.get(Math.floor(row / ROWS_PER_FILE))?.[row % ROWS_PER_FILE] ?? [],
    );
    return { items, total, next_cursor: request.cursorAt(next) };
  }

  async targets(canonical: string): Promise<Target[]> {
    const found = await this.#lookUp(canonical);
    const records = found.flatMap(({ problem, record, entry }) =>
      problem || entry || !record ? [] : [record],
    );
    // An address leads to its record, and the record says what it holds.
    const read = await Promise.all(records.slice(0, 20).map((record) => this.#lookUp(record)));
    return [...found, ...read.flat()];
  }

  async #lookUp(canonical: string): Promise<Target[]> {
    return pick((await this.#fromPack<Target[]>('refs', refKey(canonical))) ?? [], canonical);
  }

  async problem(id: string): Promise<ProblemOut> {
    const problem = await this.#fromPack<ProblemOut>('problems', id);
    if (!problem) throw new Error(`${id} is in the index and not in its file`);
    return problem;
  }
}

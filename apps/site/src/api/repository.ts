import type { ProblemOut } from './contract.ts';
import { problemFile, refKey, refShard } from './refs.ts';
import {
  API_FILES,
  type ListFiles,
  type Meta,
  type ProblemFile,
  type RefFile,
  type Target,
} from './stored.ts';

/** Where answers come from. A database would replace this and nothing else. See ADR 0005. */
export interface Repository {
  meta(): Promise<Meta>;
  /** Everything a canonical identifier could stand for. */
  targets(canonical: string): Promise<Target[]>;
  problem(id: string): Promise<ProblemOut>;
  list<K extends keyof ListFiles>(name: K): Promise<ListFiles[K]>;
}

export interface Assets {
  fetch: typeof fetch;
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
    // The host is ignored: only the path selects a file.
    const response = await this.#assets.fetch(new URL(`${API_FILES}/${name}`, 'https://assets'));
    if (!response.ok) throw new Error(`The API file ${name} is missing: ${response.status}`);
    return (await response.json()) as T;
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

  list<K extends keyof ListFiles>(name: K): Promise<ListFiles[K]> {
    return this.#keep(`${name}.json`);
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
    const key = refKey(canonical);
    const file = await this.#read<RefFile>(`refs/${refShard(key)}.json`);
    return pick(Object.hasOwn(file, key) ? (file[key] ?? []) : [], canonical);
  }

  async problem(id: string): Promise<ProblemOut> {
    const file = await this.#read<ProblemFile>(`problems/${problemFile(id)}.json`);
    const problem = Object.hasOwn(file, id) ? file[id] : undefined;
    if (!problem) throw new Error(`${id} is in the index and not in its file`);
    return problem;
  }
}

import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { NumberedEntity } from './ids.ts';
import { compareText } from './json.ts';
import { IdLedger, ledgerEntry } from './ledger.ts';
import { parseNdjson, toFiles } from './ndjson.ts';
import {
  type Dataset,
  emptyDataset,
  type Row,
  TABLE_NAMES,
  TABLES,
  type TableName,
} from './tables.ts';

function isMissing(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

async function readIfPresent(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

/**
 * Leaves an identical file alone, and says whether it wrote. The new file is written beside
 * the old one first, so a job that is stopped cannot leave half a file.
 */
async function writeIfChanged(path: string, content: string): Promise<boolean> {
  if ((await readIfPresent(path)) === content) return false;
  await writeFile(`${path}.new`, content);
  await rename(`${path}.new`, path);
  return true;
}

/** Reads and writes a checkout of the data repository. See SPEC 5.2 for the layout. */
export class RecordStore {
  readonly root: string;

  constructor(root: string) {
    this.root = root;
  }

  #tableDir(table: TableName): string {
    return join(this.root, TABLES[table].kind === 'record' ? 'records' : 'derived', table);
  }

  async #dataFiles(table: TableName): Promise<string[]> {
    try {
      const names = await readdir(this.#tableDir(table));
      return names.filter((name) => name.endsWith('.ndjson')).sort(compareText);
    } catch (error) {
      if (isMissing(error)) return [];
      throw error;
    }
  }

  /** An absent table reads as empty. */
  async read<T extends TableName>(table: T): Promise<Row<T>[]> {
    const rows: Row<T>[] = [];
    for (const name of await this.#dataFiles(table)) {
      const path = join(this.#tableDir(table), name);
      for (const row of parseNdjson(table, await readFile(path, 'utf8'), path)) rows.push(row);
    }
    return rows;
  }

  async readAll(): Promise<Dataset> {
    const dataset = emptyDataset();
    for (const table of TABLE_NAMES) Object.assign(dataset, { [table]: await this.read(table) });
    return dataset;
  }

  /**
   * Replaces a whole table, so pass every row and not only new ones. Returns the
   * files that changed; writing the same rows again returns none.
   */
  async write<T extends TableName>(table: T, rows: Iterable<Row<T>>): Promise<string[]> {
    const files = toFiles(table, rows);
    const dir = this.#tableDir(table);
    const changed: string[] = [];
    await mkdir(dir, { recursive: true });
    for (const [name, content] of files) {
      const path = join(dir, name);
      if (await writeIfChanged(path, content)) changed.push(path);
    }
    for (const name of await this.#dataFiles(table)) {
      if (files.has(name)) continue;
      const path = join(dir, name);
      await rm(path);
      changed.push(path);
    }
    return changed;
  }

  async readLedger(entity: NumberedEntity): Promise<IdLedger> {
    const content = (await readIfPresent(join(this.root, 'ids', `${entity}.ndjson`))) ?? '';
    const entries = content
      .split('\n')
      .filter((line) => line !== '')
      .map((line) => ledgerEntry.parse(JSON.parse(line)));
    return new IdLedger(entity, entries);
  }

  /** Refuses to drop or change an ID that was already issued. */
  async writeLedger(ledger: IdLedger): Promise<boolean> {
    const issued = (await this.readLedger(ledger.entity)).entries;
    for (const [index, entry] of issued.entries()) {
      if (ledger.entries[index]?.issued_for !== entry.issued_for) {
        throw new Error(`${entry.id} was already issued for ${entry.issued_for}`);
      }
    }
    await mkdir(join(this.root, 'ids'), { recursive: true });
    return writeIfChanged(
      join(this.root, 'ids', `${ledger.entity}.ndjson`),
      ledger.entries.map((entry) => `${JSON.stringify(entry)}\n`).join(''),
    );
  }
}

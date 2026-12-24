import { sha256Hex } from '@whatssettled/core/hash';

// A pack holds many small records in one compressed file, so the number of files
// does not grow with the number of problems. The Worker finds the file from the
// key, and reads one line of it. The build and the Worker share this file. See
// ADR 0015.

/** Where a key is. `packs` is a power of two, so it rarely changes as data grows. */
export function packOf(key: string, packs: number): number {
  return Number.parseInt(sha256Hex(key).slice(0, 8), 16) % packs;
}

export function packFile(folder: string, pack: number): string {
  return `${folder}/${pack}.gz`;
}

/** JSON has no line breaks or tabs of its own, so neither can be mistaken for part of a record. */
const start = (key: string) => `\n${JSON.stringify(key)}\t`;

export function packText(records: Iterable<readonly [key: string, value: unknown]>): string {
  let text = '';
  for (const [key, value] of records) text += `${start(key)}${JSON.stringify(value)}`;
  return `${text}\n`;
}

/** Parses only the record that was asked for. */
export function findInPack<T>(text: string, key: string): T | null {
  const line = start(key);
  const at = text.indexOf(line);
  if (at === -1) return null;
  return JSON.parse(text.slice(at + line.length, text.indexOf('\n', at + line.length))) as T;
}

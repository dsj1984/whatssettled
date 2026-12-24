import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import type { RawItem } from '@whatssettled/adapter-kit';
import { sha256Hex } from '@whatssettled/core';
import { z } from 'zod';

/**
 * Everything one run fetched, as one compressed file. It is enough to parse the
 * source again later without asking for it a second time.
 *
 * The file is NDJSON. A line holds a context or an item, and an item uses the
 * context above it: thousands of files from one commit share theirs.
 */
const line = z.union([
  z.strictObject({ context: z.record(z.string(), z.string()) }),
  z.strictObject({ name: z.string(), url: z.string(), body: z.string() }),
]);

export interface Bundle {
  readonly sha256: string;
  readonly bytes: number;
  readonly compressed: Uint8Array;
}

export function packItems(items: readonly RawItem[]): Bundle {
  const lines: string[] = [];
  let context: string | null = null;
  for (const item of items) {
    const next = JSON.stringify({ context: item.context });
    if (next !== context) lines.push(next);
    context = next;
    lines.push(JSON.stringify({ name: item.name, url: item.url, body: item.body }));
  }
  const content = Buffer.from(lines.map((each) => `${each}\n`).join(''));
  return { sha256: sha256Hex(content), bytes: content.length, compressed: gzipSync(content) };
}

/** Fails when the file is not the one that was saved. */
export function unpackItems(compressed: Uint8Array, sha256: string): RawItem[] {
  const content = gunzipSync(compressed);
  const found = sha256Hex(content);
  if (found !== sha256) throw new Error(`Snapshot ${sha256} is damaged: its hash is ${found}`);
  const items: RawItem[] = [];
  let context: Record<string, string> = {};
  for (const text of content.toString('utf8').split('\n')) {
    if (text === '') continue;
    const parsed = line.parse(JSON.parse(text));
    if ('context' in parsed) context = parsed.context;
    else items.push({ ...parsed, context });
  }
  return items;
}

/** SPEC 3.4. */
export function snapshotKey(sourceId: string, runId: string, at: Date): string {
  const [year, month, day] = at.toISOString().slice(0, 10).split('-');
  return `raw/${sourceId}/${year}/${month}/${day}/${runId}/items.ndjson.gz`;
}

export interface SnapshotStore {
  put(key: string, content: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array>;
}

/** A folder. In production the workflow copies it to R2, so no storage key reaches this code. */
export class SnapshotFolder implements SnapshotStore {
  readonly root: string;

  constructor(root: string) {
    this.root = root;
  }

  async put(key: string, content: Uint8Array): Promise<void> {
    const file = path.join(this.root, key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
  }

  async get(key: string): Promise<Uint8Array> {
    return readFile(path.join(this.root, key));
  }
}

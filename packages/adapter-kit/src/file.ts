import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { HttpClient } from './http.ts';
import type { SourceManifest } from './manifest.ts';
import type { RawItem } from './types.ts';

type FileInput = Extract<SourceManifest, { kind: 'file' }>['file'];

async function read(file: FileInput, http: HttpClient, repoRoot: string): Promise<RawItem[]> {
  if ('url' in file || 'urls' in file) {
    const items: RawItem[] = [];
    for (const url of 'url' in file ? [file.url] : file.urls) {
      const name = path.posix.basename(new URL(url).pathname) || 'download';
      items.push({ name, url, body: (await http.get(url)).body, context: {} });
    }
    return items;
  }
  const dir = path.join(repoRoot, file.dir);
  const names = (await readdir(dir, { recursive: true }))
    .filter((name) => file.extensions.includes(path.extname(name)))
    .sort();
  return Promise.all(
    names.map(async (name) => ({
      name: name.split(path.sep).join('/'),
      url: path.posix.join(file.dir, name.split(path.sep).join('/')),
      body: await readFile(path.join(dir, name), 'utf8'),
      context: {},
    })),
  );
}

/** A checksum over names and contents stands in for a version. */
export async function probeFile(
  file: FileInput,
  http: HttpClient,
  repoRoot: string,
): Promise<string> {
  const hash = createHash('sha256');
  for (const item of await read(file, http, repoRoot)) {
    hash.update(JSON.stringify([item.name, item.body]));
  }
  return `sha256:${hash.digest('hex')}`;
}

export async function* fetchFile(
  file: FileInput,
  http: HttpClient,
  repoRoot: string,
): AsyncIterable<RawItem> {
  yield* await read(file, http, repoRoot);
}

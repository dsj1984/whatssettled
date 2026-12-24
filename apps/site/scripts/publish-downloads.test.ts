import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { describeFile } from './downloads.ts';
import { publishAssets, publishDownloads } from './publish-downloads.ts';

let folder: string;
let calls: string[];
let stored: Set<string>;
let failures: number;

const request = (async (url: string, init: RequestInit = {}) => {
  const path = new URL(url).pathname.split('/r2/buckets')[1] ?? '';
  const method = init.method ?? 'GET';
  if (failures > 0) {
    failures -= 1;
    return new Response(null, { status: 503 });
  }
  calls.push(`${method} ${path}`);
  if (method === 'POST') stored.add('/whatssettled-downloads');
  else if (method === 'PUT') stored.add(path);
  else if (!stored.has(path)) return new Response(null, { status: 404 });
  return new Response('{}');
}) as typeof fetch;
const account = { id: 'account', token: 'token', request, pause: 0 };

async function writeManifest(files: object[]) {
  const manifest = {
    data_as_of: '2026-12-24T01:00:00Z',
    data_commit: null,
    license: 'CC-BY-4.0',
    files,
  };
  await writeFile(join(folder, 'manifest.json'), JSON.stringify(manifest));
}

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'downloads-'));
  await writeFile(join(folder, 'a.txt'), 'a');
  await writeManifest([describeFile('a.txt', Buffer.from('a'))]);
  calls = [];
  stored = new Set();
  failures = 0;
});
afterEach(() => rm(folder, { recursive: true }));

it('makes the bucket, uploads, and lists the files last', async () => {
  expect(await publishDownloads(folder, account)).toEqual(['latest', '2026-12']);
  const base = '/whatssettled-downloads';
  expect(calls).toEqual([
    `GET ${base}`,
    'POST ',
    `PUT ${base}/objects/latest/a.txt`,
    `PUT ${base}/objects/latest/manifest.json`,
    `GET ${base}/objects/2026-12/manifest.json`,
    `PUT ${base}/objects/2026-12/a.txt`,
    `PUT ${base}/objects/2026-12/manifest.json`,
  ]);
});

it('never replaces the copy of a month', async () => {
  await publishDownloads(folder, account);
  expect(await publishDownloads(folder, account)).toEqual(['latest']);
});

it('tries again when Cloudflare is busy, and then gives up', async () => {
  failures = 2;
  await expect(publishDownloads(folder, account)).resolves.toHaveLength(2);
  failures = 3;
  await expect(publishDownloads(folder, account)).rejects.toThrow('503');
});

it('refuses a file that changed, and a name that leaves the folder', async () => {
  await writeFile(join(folder, 'a.txt'), 'b');
  await expect(publishDownloads(folder, account)).rejects.toThrow('a.txt is not the file');
  await writeManifest([{ ...describeFile('x', Buffer.from('')), name: '../secret' }]);
  await expect(publishDownloads(folder, account)).rejects.toThrow();
});

it('keeps the assets of a version', async () => {
  expect(await publishAssets(folder, account)).toBe(2);
  expect(stored).toContain('/whatssettled-downloads/objects/assets/a.txt');
});

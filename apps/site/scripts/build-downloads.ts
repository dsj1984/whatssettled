import { createReadStream } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { createGzip } from 'node:zlib';
import {
  type Row,
  SITE_ORIGIN,
  serializeRow,
  TABLE_NAMES,
  type TableName,
} from '@whatssettled/core';
import { buildIndexFile, creditsFile, licenseFile } from '../src/api/download-files.ts';
import { siteIndex } from '../src/lib/site-data.ts';
import { describeFile, MANIFEST, type Manifest } from './downloads.ts';
import { writeParts } from './parts.ts';

// Writes the bulk files to deploy/downloads. The deploy job uploads them.

const database = process.env.SITE_DATABASE;
const index = siteIndex();
if (!database || index.sample) {
  throw new Error('Downloads are made from real data. Set SITE_DATABASE to a built database.');
}
const target = fileURLToPath(new URL('../deploy/downloads', import.meta.url));
await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });

const files: Manifest['files'] = [];
async function save(name: string, content: Uint8Array): Promise<void> {
  await writeFile(join(target, name), content);
  files.push(describeFile(name, content));
}

/** In a stream, because a table or the database can be larger than memory allows. */
async function saveCompressed(name: string, content: Readable): Promise<void> {
  const parts = writeParts(target, name);
  await pipeline(content, createGzip(), parts.stream);
  files.push(...parts.files);
}

function* linesOf<T extends TableName>(table: T, rows: readonly Row<T>[]): Generator<string> {
  let text = '';
  for (const row of rows) {
    text += `${serializeRow(table, row)}\n`;
    if (text.length < 1_000_000) continue;
    yield text;
    text = '';
  }
  yield text;
}

await saveCompressed('whatssettled.sqlite.gz', createReadStream(database));
for (const table of TABLE_NAMES) {
  await saveCompressed(`${table}.ndjson.gz`, Readable.from(linesOf(table, index.data[table])));
}
await save('index.json', Buffer.from(JSON.stringify(buildIndexFile(index))));
await save('LICENSE.txt', Buffer.from(licenseFile(SITE_ORIGIN)));
await save('SOURCES.md', Buffer.from(creditsFile(index.data.sources)));
await save(
  'SHA256SUMS.txt',
  Buffer.from(files.map(({ name, sha256 }) => `${sha256}  ${name}\n`).join('')),
);
const manifest: Manifest = {
  data_as_of: index.asOf,
  data_commit: process.env.DATA_COMMIT ?? null,
  license: 'CC-BY-4.0',
  files,
};
await writeFile(join(target, MANIFEST), JSON.stringify(manifest, null, 2));
const bytes = files.reduce((sum, file) => sum + file.bytes, 0);
console.log(`Wrote ${files.length} files to download, ${(bytes / 1e6).toFixed(1)} MB`);

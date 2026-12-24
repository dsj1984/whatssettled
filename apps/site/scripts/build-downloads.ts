import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { SITE_ORIGIN, serializeRow, TABLE_NAMES } from '@whatssettled/core';
import { buildIndexFile, creditsFile, licenseFile } from '../src/api/download-files.ts';
import { siteIndex } from '../src/lib/site-data.ts';
import { describeFile, MANIFEST, type Manifest } from './downloads.ts';

// Writes the bulk files to deploy/downloads. The deploy job uploads them.

const database = process.env.SITE_DATABASE;
const index = siteIndex();
if (!database || index.sample) {
  throw new Error('Downloads are made from real data. Set SITE_DATABASE to a built database.');
}
const compress = promisify(gzip);
const target = fileURLToPath(new URL('../deploy/downloads', import.meta.url));
await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });

const files: Manifest['files'] = [];
async function save(name: string, content: Uint8Array): Promise<void> {
  await writeFile(join(target, name), content);
  files.push(describeFile(name, content));
}

await save('whatssettled.sqlite.gz', await compress(await readFile(database)));
for (const table of TABLE_NAMES) {
  const lines = index.data[table].map((row) => `${serializeRow(table, row)}\n`);
  await save(`${table}.ndjson.gz`, await compress(lines.join('')));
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

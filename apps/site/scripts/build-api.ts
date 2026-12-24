import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_ORIGIN } from '@whatssettled/core';
import { loadAdapters, readEntries } from '@whatssettled/pipeline';
import { buildApiFiles } from '../src/api/build.ts';
import { checkApiFiles } from '../src/api/check.ts';
import { openApiDocument } from '../src/api/openapi.ts';
import { API_FILES } from '../src/api/stored.ts';
import { siteIndex } from '../src/lib/site-data.ts';

// Adds the files the API answers from to a built site. Runs after `astro build`,
// which empties dist/. Every answer is checked against the published schema.

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));

async function write(path: string, content: unknown): Promise<void> {
  const file = join(dist, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(content));
}

const index = siteIndex();
// The sample was read by hand, so no adapter can read its entries.
const entries = index.sample ? [] : readEntries(index.data, await loadAdapters(repoRoot));
const files = buildApiFiles(index, entries, process.env.CODE_COMMIT ?? '');
checkApiFiles(files);
for (const [name, content] of files) await write(`${API_FILES}/${name}`, content);
await write('/api/v1/openapi.json', openApiDocument(SITE_ORIGIN));
console.log(`The API has ${files.size} files`);

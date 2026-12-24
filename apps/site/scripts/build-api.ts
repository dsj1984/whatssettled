import { fileURLToPath } from 'node:url';
import { SITE_ORIGIN } from '@whatssettled/core';
import { entryReader, loadAdapters } from '@whatssettled/pipeline';
import { buildApiFiles } from '../src/api/build.ts';
import { openApiDocument } from '../src/api/openapi.ts';
import { API_FILES } from '../src/api/stored.ts';
import { siteIndex } from '../src/lib/site-data.ts';
import { writeFiles } from './dist.ts';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));

/** The files that the API answers from. */
export async function buildApi(): Promise<void> {
  const index = siteIndex();
  // The sample was read by hand, so no adapter can read its entries.
  const entryOf = index.sample ? () => null : entryReader(index.data, await loadAdapters(repoRoot));
  const files = buildApiFiles(index, entryOf, process.env.CODE_COMMIT ?? '');
  const count = await writeFiles(files, API_FILES);
  await writeFiles([['/api/v1/openapi.json', JSON.stringify(openApiDocument(SITE_ORIGIN))]]);
  console.log(`The API has ${count} files`);
}

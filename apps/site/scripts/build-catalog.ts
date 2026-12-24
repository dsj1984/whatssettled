import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCatalogFiles } from '../src/explore/build.ts';
import { catalogEntries, fieldCounts } from '../src/lib/lists.ts';
import { siteIndex } from '../src/lib/site-data.ts';

// Adds the files that search and filters read to a built site. Runs after
// `astro build`, which empties dist/.

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const index = siteIndex();
const fields = fieldCounts(index).map(({ id, name, parent }) => ({ id, name, parent }));
const files = buildCatalogFiles(catalogEntries(index, fields), fields);
for (const [path, content] of files) {
  const file = join(dist, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content);
}
console.log(`The catalog has ${files.size} files`);

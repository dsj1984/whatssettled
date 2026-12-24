import { buildCatalogFiles } from '../src/explore/build.ts';
import { catalogEntries, fieldCounts } from '../src/lib/lists.ts';
import { siteIndex } from '../src/lib/site-data.ts';
import { writeFiles } from './dist.ts';

/** The files that search and filters read. */
export async function buildCatalog(): Promise<void> {
  const index = siteIndex();
  const fields = fieldCounts(index).map(({ id, name, parent }) => ({ id, name, parent }));
  const files = buildCatalogFiles(catalogEntries(index, fields), fields);
  console.log(`The catalog has ${await writeFiles(files)} files`);
}

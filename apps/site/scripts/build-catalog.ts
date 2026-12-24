import { buildCatalogFiles } from '../src/explore/build.ts';
import { catalogEntries, fieldCounts } from '../src/lib/lists.ts';
import { ringFiles } from '../src/lib/settled-share.ts';
import { siteIndex } from '../src/lib/site-data.ts';
import { writeFiles } from './dist.ts';

/** The files that search and filters read. */
export async function buildCatalog(): Promise<void> {
  const index = siteIndex();
  const fields = fieldCounts(index).map(({ count, ...field }) => field);
  const entries = catalogEntries(index, fields);
  const rowOf = new Map(entries.map(({ row }, i) => [row.id, i]));
  const files = buildCatalogFiles(entries, fields, ringFiles(index, rowOf));
  console.log(`The catalog has ${await writeFiles(files)} files`);
}

import { buildCatalogFiles } from '../src/explore/build.ts';
import { Catalog } from '../src/explore/catalog.ts';
import { buildFilledLists } from '../src/filled-lists/build.ts';
import { evidenceFile } from '../src/lib/evidence.ts';
import { catalogEntries, fieldCounts } from '../src/lib/lists.ts';
import { ringFile } from '../src/lib/settled-share.ts';
import { siteIndex } from '../src/lib/site-data.ts';
import { writeFiles } from './dist.ts';

/** The files that search and filters read, and the lists that work without scripts. */
export async function buildCatalog(): Promise<void> {
  const index = siteIndex();
  const fields = fieldCounts(index).map(({ count, ...field }) => field);
  const entries = catalogEntries(index, fields);
  const files = buildCatalogFiles(entries, fields, ringFile(index), evidenceFile(index));
  console.log(`The catalog has ${await writeFiles(files)} files`);

  const catalog = await Catalog.open(async (path) => {
    const file = files.get(path);
    return new Response(file as BodyInit | undefined, { status: file === undefined ? 404 : 200 });
  });
  const lists = await buildFilledLists(index, catalog);
  console.log(`The lists behind a query have ${await writeFiles(lists)} files`);
}

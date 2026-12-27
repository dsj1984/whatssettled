import { readFile } from 'node:fs/promises';
import { buildCatalogFiles } from '../src/explore/build.ts';
import { Catalog } from '../src/explore/catalog.ts';
import { checkFamous, type FamousQuestions } from '../src/explore/check-famous.ts';

// Asks search the famous questions of famous-questions.json, on a live site or, without an
// address, on the database that SITE_DATABASE names. Fails when too few lead to their page.

async function fromDatabase(): Promise<Catalog> {
  const { catalogEntries, fieldCounts } = await import('../src/lib/lists.ts');
  const { siteIndex } = await import('../src/lib/site-data.ts');
  const index = siteIndex();
  const fields = fieldCounts(index).map(({ count, ...field }) => field);
  const files = buildCatalogFiles(catalogEntries(index, fields), fields);
  return Catalog.open(async (path) => {
    const file = files.get(path);
    return new Response(file as BodyInit | undefined, { status: file === undefined ? 404 : 200 });
  });
}

const [site] = process.argv.slice(2);
if (!site && !process.env.SITE_DATABASE) {
  // The sample has none of these pages.
  console.error('Set SITE_DATABASE, or give a site address. See docs/testing-strategy.md');
  process.exit(1);
}
const catalog = site
  ? await Catalog.open((path) =>
      fetch(new URL(path, site), { signal: AbortSignal.timeout(20_000) }),
    )
  : await fromDatabase();
const file = new URL('../src/explore/famous-questions.json', import.meta.url);
const asked = JSON.parse(await readFile(file, 'utf8')) as FamousQuestions;
const { scores, missed, withoutPage, passes } = await checkFamous(catalog, asked);

for (const { search, first } of missed) {
  console.log(`Not in the first five: “${search}”. First: ${first[0] ?? 'nothing'}`);
}
console.log(`\nNo page yet: ${withoutPage.length}`);
for (const question of withoutPage) console.log(`  ${question}`);
console.log('\nFound in the first five results');
for (const [kind, { found, asked: total }] of Object.entries(scores)) {
  console.log(`  ${kind}: ${found} of ${total}`);
}
if (!passes) {
  console.error('\nToo few searches lead to their page. See docs/testing-strategy.md');
  process.exit(1);
}

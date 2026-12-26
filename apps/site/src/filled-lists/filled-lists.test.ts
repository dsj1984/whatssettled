import { expect, it } from 'vitest';
import { buildCatalogFiles } from '../explore/build.ts';
import { Catalog } from '../explore/catalog.ts';
import { parseState } from '../explore/state.ts';
import { evidenceFile } from '../lib/evidence.ts';
import { catalogEntries, fieldCounts } from '../lib/lists.ts';
import { ringFile } from '../lib/settled-share.ts';
import { states } from '../lib/testing.ts';
import { readFromPack } from '../packs/read.ts';
import { buildFilledLists, filledAddresses } from './build.ts';
import { FILLED_LISTS, type FilledList, LISTS_META, type ListsMeta } from './stored.ts';

const fields = fieldCounts(states).map(({ count, ...field }) => field);
const catalogFiles = buildCatalogFiles(
  catalogEntries(states, fields),
  fields,
  ringFile(states),
  evidenceFile(states),
);
const answer = (file: string | Uint8Array | undefined) =>
  new Response(file as BodyInit | undefined, { status: file === undefined ? 404 : 200 });
const catalog = await Catalog.open(async (path) => answer(catalogFiles.get(path)));
const files = new Map(await buildFilledLists(states, catalog));
const assets = {
  fetch: async (input: RequestInfo | URL) => answer(files.get(new URL(String(input)).pathname)),
};
const meta = JSON.parse(String(files.get(LISTS_META))) as ListsMeta;
const read = (address: string) =>
  readFromPack<FilledList>(assets, FILLED_LISTS, meta.packs, address);

it('has every list that a ring or /evidence links to, with the rows a browser would show', async () => {
  const addresses = filledAddresses(states);
  expect(addresses).toContain('/browse?ring=open');
  expect(addresses).toContain('/browse?ring=all.math');
  expect(addresses).toContain('/browse?field=physics&ring=open');
  expect(addresses.some((address) => address.startsWith('/browse?evidence='))).toBe(true);
  for (const address of addresses) {
    const list = await read(address);
    const known = new Set(meta.fields);
    const result = await catalog.explore(
      parseState(new URL(address, 'https://site.invalid'), known),
    );
    expect(list?.html['explore-rows'].match(/<li class="row">/g)?.length ?? 0, address).toBe(
      result.rows.length,
    );
    for (const { id } of result.rows) expect(list?.html['explore-rows']).toContain(id);
  }
});

it('has the later pages too, and nothing for other filters', async () => {
  const second = await read('/browse?ring=all&page=2');
  expect(second?.html['explore-rows']).not.toBe('');
  expect(second?.html['explore-rows']).not.toBe(
    (await read('/browse?ring=all'))?.html['explore-rows'],
  );
  expect(await read('/browse?field=physics&status=open')).toBeNull();
});

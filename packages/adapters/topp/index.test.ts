import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// Each holds the title and the first sentence on the status. The rest has no license.
const folder = path.join(import.meta.dirname, 'fixtures');
const items = readdirSync(folder).map((file) => {
  const name = path.basename(file, '.html');
  const body = readFileSync(path.join(folder, file), 'utf8');
  return { name, url: `https://topp.openproblem.net/${name}`, body, context: {} };
});
const itemOf = (name: string) => {
  const item = items.find((each) => each.name === name);
  if (!item) throw new Error(`${name} is missing`);
  return item;
};
const factsOf = (name: string) => {
  const [record] = readItem(adapter, itemOf(name));
  if (!record) throw new Error(`${name} has no record`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: { ...itemOf('p3'), body: itemOf('p3').body.replace('Open.', 'Withdrawn.') },
});

it('reads the word that the status opens with', () => {
  expect(factsOf('p3').positions).toMatchObject([{ value: 'open', original_word: 'Open' }]);
  expect(factsOf('p8').positions).toMatchObject([
    { value: 'solved_unspecified', original_word: 'Solved' },
  ]);
  expect(factsOf('p1').positions[0]?.original_word).toBe('Just solved');
});

it('opens no page when the status is a story, or takes its first word back', () => {
  for (const name of ['p2', 'p11', 'p12', 'p70']) {
    expect(factsOf(name)).toMatchObject({ page: null, positions: [] });
  }
});

it('keeps formulas in a title, and copies no wording', () => {
  expect(factsOf('p7')).toMatchObject({
    page: { title: '$k$-sets' },
    statements: [{ body: null }],
  });
});

it('reads a heading that breaks over two lines', () => {
  expect(itemOf('p4').body).toMatch(/Problem\s*\n/);
  expect(factsOf('p4').page?.title).toBe('Union of Fat Objects in 3D');
});

it('still reads the formulas of the pages before December 2026', () => {
  const old = '<h1>Problem 7: <span class="math inline">k</span>-sets</h1>';
  const body = itemOf('p7').body.replace(/<h1.*<\/h1>/s, old);
  expect(readItem(adapter, { ...itemOf('p7'), body })[0]?.title).toBe('$k$-sets');
});

it('asks for each problem on the list', async () => {
  const asked: string[] = [];
  const get = async (url: string) => {
    asked.push(url);
    const list =
      "<a href='/p1'>Problem 1</a> <a href='/p1'>again</a> <a href='/p23'>Problem 23</a>";
    return { url, body: url.endsWith('by_number') ? list : 'page', etag: null };
  };
  const http = { get } as unknown as Parameters<typeof adapter.fetch>[0]['http'];
  const names = [];
  const context = { http } as unknown as Parameters<typeof adapter.fetch>[0];
  for await (const { name } of adapter.fetch(context)) names.push(name);
  expect(names).toEqual(['p1', 'p23']);
  expect(asked.at(-1)).toBe('https://topp.openproblem.net/p23');
});

import { expect, it } from 'vitest';
import { buildPacks, packsFor } from './build.ts';
import { readFromPack } from './read.ts';

const records = new Map<string, unknown>(
  Array.from({ length: 6000 }, (_, i) => [`key ${i}`, { i, text: 'x'.repeat(i % 700) }]),
);
records.set('a "quoted"\tkey\nwith breaks', { text: 'line\nbreak\tand tab' });
records.set('key', 'a key that others start with');
const keys = [...records.keys()];
const packs = packsFor(keys, (key) => records.get(key));
const files = new Map(buildPacks('/f', packs, keys, (key) => records.get(key)));
const assets = {
  fetch: async (input: RequestInfo | URL) => {
    const file = files.get(new URL(String(input)).pathname);
    return new Response(file ? Buffer.from(file) : null, { status: file ? 200 : 404 });
  },
};

it('finds every record, whatever is in its key', async () => {
  expect(files.size).toBe(packs);
  expect(Math.log2(packs) % 1).toBe(0);
  expect(packs).toBeGreaterThan(1);
  for (const key of ['key', 'key 7', 'key 2999', 'a "quoted"\tkey\nwith breaks']) {
    expect(await readFromPack(assets, '/f', packs, key)).toEqual(records.get(key));
  }
});

it.each(['key 6000', '', 'constructor', '"key"', 'key 7\t{'])('has no %j', async (key) => {
  expect(await readFromPack(assets, '/f', packs, key)).toBeNull();
});

it('tells a missing file from an unknown key', async () => {
  await expect(readFromPack(assets, '/other', packs, 'key')).rejects.toThrow('is missing: 404');
});

it('makes one pack of nothing', () => {
  expect(packsFor([], () => null)).toBe(1);
  expect([...buildPacks('/f', 1, [], () => null)]).toHaveLength(1);
});

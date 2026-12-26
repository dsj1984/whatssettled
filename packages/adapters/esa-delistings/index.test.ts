import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { LIST_URL } from './manifest.ts';

// The whole answer of the service, as it was on 2026-12-26.
const item = {
  name: 'delisted.json',
  url: LIST_URL,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/delisted.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('"Extinction"', '"Error"') },
});

it('asks whether an animal recovered or died out, by why it left the list', () => {
  expect(factsOf('94')).toMatchObject({
    page: { key: 'esa-delisting:94', title: "Has Kirtland's Warbler recovered?" },
    positions: [{ value: 'confirmed', original_word: 'Recovery' }],
  });
  expect(factsOf('6789')).toMatchObject({
    page: { title: 'Is the Caribbean monk seal extinct?' },
    positions: [{ value: 'confirmed', original_word: 'Extinction' }],
  });
});

it('says so where only one population recovered', () => {
  const titles = records.map(({ title }) => title);
  expect(titles).toContain('Has the Humpback whale recovered (Hawaii population)?');
  expect(titles).toContain('Has the Gray wolf recovered in part of its range?');
  expect(titles).toContain('Has the Bald Eagle recovered in the lower 48 states?');
  expect(new Set(titles).size).toBe(titles.length);
});

it('stops when the columns change', () => {
  expect(() =>
    readItem(adapter, { ...item, body: item.body.replace('"id": "cn"', '"id": "xx"') }),
  ).toThrow(/columns/);
});

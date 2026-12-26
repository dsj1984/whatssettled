import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const name = 'noaa-2026.json';
const item = {
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/tsunamis/lists/${name}`,
  body: readFileSync(path.join(import.meta.dirname, 'lists', name), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const facts = records.map((record) => emitFacts(adapter, record));
const pageOf = (id: string) => facts.find(({ page }) => page?.key === `tsunami:${id}`);

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('"validity": 4', '"validity": 9') },
  complete: true,
});

it('repeats how sure the database is', () => {
  expect(pageOf('603')).toMatchObject({
    page: {
      title: 'Was there a tsunami near northwestern Honshu Island (Japan) on September 25, 1810?',
    },
    positions: [{ value: 'confirmed', original_word: 'definite tsunami' }],
  });
  expect(pageOf('460')).toMatchObject({
    page: {
      title: 'Was there a tsunami near Ilfracombe, England (United Kingdom) on February 27, 1756?',
    },
    positions: [{ value: 'stated_open', original_word: 'questionable tsunami' }],
  });
});

it('gives every event a title of its own, with years before our era', () => {
  const titles = facts.map(({ page }) => page?.title);
  expect(new Set(titles).size).toBe(titles.length);
  expect(titles.some((title) => title?.endsWith(' BC?'))).toBe(true);
});

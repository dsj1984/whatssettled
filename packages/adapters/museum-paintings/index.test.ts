import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'paintings.json',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'results/paintings.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (title: string) => {
  const record = records.find((each) => each.title === title);
  if (!record) throw new Error(`${title} is missing`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('"Possibly"', '"Perhaps"') },
});

it('leaves a painting open that a museum is not sure of', () => {
  expect(factsOf('Did Goya paint “Majas on a Balcony”?')).toMatchObject({
    positions: [{ value: 'stated_open' }],
  });
});

it('takes a name that a museum withdrew as answered', () => {
  expect(factsOf('Did John La Farge paint “Orange Branch”?')).toMatchObject({
    page: { key: 'painting:met-10028', subfields: ['1213'] },
    positions: [
      { value: 'solved_unspecified', original_word: 'Formerly attributed to John La Farge' },
    ],
  });
});

it('gives each its own title', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
});

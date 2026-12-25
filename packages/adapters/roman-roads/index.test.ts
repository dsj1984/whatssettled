import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'itiner-e-2024.json',
  url: 'https://example.org/roads.json',
  body: readFileSync(path.join(import.meta.dirname, 'roads/itiner-e-2024.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('"Certain"', '"Lost"') },
});

it.each([
  ['cottae-zilil', 'Where did the Roman road from Cottae to Zilil run?', 'stated_open'],
  [
    'athens-phaleron',
    'Where did the Roman road from Athens to Phaleron run?',
    'solved_unspecified',
  ],
])('asks where %s ran', (id, title, value) => {
  const record = readItem(adapter, item).find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  expect(emitFacts(adapter, record)).toMatchObject({
    page: { key: `roman-road:${id}`, title, subfields: ['own:roman-roads'] },
    positions: [{ value }],
  });
});

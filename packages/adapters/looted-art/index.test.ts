import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'answers');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/looted-art/answers/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};
const [first] = items;
if (!first) throw new Error('The answers are missing');

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: {
    ...first,
    body: first.body.replace(/"verdict": "\w+"/, '"verdict": "unheard-of"'),
  },
  complete: true,
});

it('says whether a work went back, and when', () => {
  expect(factsOf('wikipedia-grawi-marc-foxes')).toMatchObject({
    page: {
      key: 'looted-art:wikipedia-grawi-marc-foxes',
      title: 'Was “The Foxes” by Franz Marc returned to the heirs of Kurt Grawi?',
      subfields: ['own:provenance'],
    },
    positions: [
      { value: 'solved_unspecified', original_word: 'return agreed', asserted_at: '2021' },
    ],
  });
});

it('keeps a running dispute open', () => {
  expect(factsOf('wikipedia-parthenon-marbles')).toMatchObject({
    page: {
      key: 'looted-art:wikipedia-parthenon-marbles',
      title: 'Should the Parthenon marbles in London go back to Greece?',
      subfields: ['own:provenance'],
    },
    positions: [{ value: 'stated_open', original_word: 'disputed' }],
  });
});

it('asks nothing twice, and puts each question under a subject we have', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});

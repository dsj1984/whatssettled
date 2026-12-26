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
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/historical-mysteries/answers/${name}`,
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

it('keeps a mystery open', () => {
  expect(factsOf('wikipedia-mallory-summit')).toMatchObject({
    page: {
      key: 'historical-mystery:wikipedia-mallory-summit',
      title: 'Did Mallory and Irvine reach the top of Everest in 1924?',
      subfields: ['own:historical-events'],
    },
    positions: [{ value: 'stated_open', original_word: 'missing' }],
  });
});

it('settles one that was answered', () => {
  expect(factsOf('wikipedia-anna-anderson')).toMatchObject({
    page: {
      key: 'historical-mystery:wikipedia-anna-anderson',
      title: 'Was Anna Anderson the Grand Duchess Anastasia?',
      subfields: ['own:historical-events'],
    },
    positions: [{ value: 'solved_unspecified', original_word: 'answered' }],
  });
});

it('asks nothing twice, and puts each question under a subject we have', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});

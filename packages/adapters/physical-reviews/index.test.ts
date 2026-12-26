import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'results');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/physical-reviews/results/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: null,
  complete: true,
});

it('says what a paper found, in its own words', () => {
  expect(factsOf('hicklin-2021-bloodstains')).toMatchObject({
    page: {
      key: 'physical-review:hicklin-2021-bloodstains',
      title: 'Do experts read bloodstain patterns correctly?',
      subfields: ['own:forensic-science'],
    },
    positions: [{ value: 'not_replicated', original_word: 'conclusions were often erroneous' }],
  });
});

it('takes the deciding words from the finding', () => {
  for (const { native_id, fields } of records)
    expect(String(fields.finding), native_id).toContain(fields.word);
});

it('asks nothing twice, and puts each question under a subject we have', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});

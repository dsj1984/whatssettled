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
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/isidore-manuscripts/answers/${name}`,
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

it('gives the whole span of the catalog, as what one source argues', () => {
  const munich = records.find(({ title }) => title?.includes('Clm 6281'));
  expect(factsOf(String(munich?.native_id))).toMatchObject({
    page: {
      title: 'When was the manuscript Munich, Bayerische Staatsbibliothek, Clm 6281 written?',
      subfields: ['own:manuscripts'],
    },
    positions: [{ value: 'argued', original_word: 'AD 841 to AD 860' }],
  });
});

it('leaves out dates that the catalog doubts', () => {
  for (const { fields } of records)
    expect(JSON.stringify(fields.details)).not.toMatch(/"Date in the catalog":"[^"]*(\?| or )/);
});

it('asks nothing twice, and puts each question under a subject we have', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});

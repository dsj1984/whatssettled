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
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/chemical-accidents/answers/${name}`,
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

it('says what caused an accident, and since when that is known', () => {
  expect(factsOf('us-csb-jacksonville-2007')).toMatchObject({
    page: {
      key: 'chemical-accident:us-csb-jacksonville-2007',
      title: 'What caused the 2007 explosion at a chemical plant in Jacksonville, Florida?',
      subfields: ['1504'],
    },
    positions: [
      {
        value: 'solved_unspecified',
        original_word: 'caused by a runaway chemical reaction',
        asserted_at: '2009',
      },
    ],
  });
});

it('calls a probable cause likely, not settled', () => {
  for (const { native_id, fields } of records)
    if (/likely|probable/.test(String(fields.word)))
      expect(fields.verdict, native_id).toBe('likely');
});

it('ends each name with the year of the accident, which sorts them into groups', () => {
  for (const { native_id } of records) expect(native_id).toMatch(/-(?:20\d\d|preventer)$/);
});

it('takes the deciding words from the finding', () => {
  for (const { native_id, fields } of records)
    expect(String(fields.quote), native_id).toContain(fields.word);
});

it('asks nothing twice, and puts each question under a subject we have', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});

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
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/accident-investigations/answers/${name}`,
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
  expect(factsOf('us-ntsb-minneapolis-bridge')).toMatchObject({
    page: {
      key: 'accident-investigation:us-ntsb-minneapolis-bridge',
      title: 'Why did the I-35W bridge in Minneapolis collapse in 2007?',
      subfields: ['2205'],
    },
    positions: [
      {
        value: 'solved_unspecified',
        original_word: 'inadequate load capacity, due to a design error',
        asserted_at: '2008',
      },
    ],
  });
});

it('calls a cause that the board could not determine open, or likely, but never settled', () => {
  for (const { native_id, fields } of records)
    if (/undetermined|unknown|likely|could not be determined/.test(String(fields.word)))
      expect(['open', 'likely'], native_id).toContain(fields.verdict);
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

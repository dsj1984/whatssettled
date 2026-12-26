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
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/world-bank-projects/answers/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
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

it('gives the rating in the word of the evaluators', () => {
  const [record] = records.filter(({ fields }) => fields.word === 'Moderately Unsatisfactory');
  expect(record && emitFacts(adapter, record)).toMatchObject({
    positions: [{ value: 'solved_unspecified', original_word: 'Moderately Unsatisfactory' }],
  });
  expect(JSON.stringify(record?.fields)).toContain('No, or only in part');
});

it('says on every page that a rating is no proof of an effect', () => {
  for (const { fields } of records)
    expect(JSON.stringify(fields)).toContain('does not show that the project caused what followed');
});

it('asks nothing twice, and puts each question under a subject we have', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});

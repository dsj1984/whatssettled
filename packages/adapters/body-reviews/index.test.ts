import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { asksWhatToTake, placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'results');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/body-reviews/results/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// The verdict is one of four values, checked when the file is read.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('says what a review found, in its own words', () => {
  expect(factsOf('taterra-2019-parathyroid')).toMatchObject({
    page: {
      key: 'body-review:taterra-2019-parathyroid',
      title: 'Do most people have four parathyroid glands?',
      subfields: ['2702'],
    },
    positions: [{ value: 'confirmed', original_word: 'of patients have four' }],
  });
});

it('takes the deciding words from the finding, and asks nothing twice', () => {
  for (const { native_id, fields } of records)
    expect(String(fields.finding), native_id).toContain(fields.word);
  const titles = records.map(({ title }) => title);
  expect(new Set(titles).size).toBe(titles.length);
});

it('names a subject we have for each result', () => {
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});

it('asks no reader what to take, or how much', () => {
  for (const { title } of records) expect(asksWhatToTake(title ?? ''), title ?? '').toBe(false);
});

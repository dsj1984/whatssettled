import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { isMedicalSubject, placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'results');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/society-reviews/results/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// The verdict is one of a few values, checked when the file is read.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('says what a review found, in its own words', () => {
  expect(factsOf('cespedes-lopez-2019-premium')).toMatchObject({
    page: {
      key: 'society-review:cespedes-lopez-2019-premium',
      title: 'Do homes with an energy certificate sell for more?',
      subfields: ['own:housing'],
    },
    positions: [{ value: 'candidate', original_word: 'overall price premium of 4.20%' }],
  });
});

it('keeps apart no effect, too little evidence and answers that depend', () => {
  const values = (value: string) => records.filter(({ fields }) => fields.result === value).length;
  expect(values('confirmed')).toBeGreaterThan(100);
  expect(values('not_replicated')).toBeGreaterThan(40);
  expect(values('mixed')).toBeGreaterThan(20);
  expect(values('stated_open')).toBeGreaterThan(5);
});

it('takes the deciding words from the finding, and asks nothing twice', () => {
  for (const { native_id, fields } of records)
    expect(String(fields.finding), native_id).toContain(fields.word);
  const titles = records.map(({ title }) => title);
  expect(titles.filter((title, at) => titles.indexOf(title) !== at)).toEqual([]);
});

it('reads each review once', () => {
  const dois = items.map(({ body }) => JSON.parse(body).doi.toLowerCase());
  expect(new Set(dois).size).toBe(dois.length);
});

it('names a subject we have for each result, and none of medicine', () => {
  for (const { native_id, fields } of records) {
    const code = String(fields.subfield);
    expect(placeOfCode(code), native_id).toBeTruthy();
    expect(isMedicalSubject(`subfields/${code}`), native_id).toBe(false);
    expect(isMedicalSubject(`fields/${code.slice(0, 2)}`), native_id).toBe(false);
  }
});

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
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/policy-reviews/results/${name}`,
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
  expect(factsOf('cohn-2020-rear-end')).toMatchObject({
    page: {
      key: 'policy-review:cohn-2020-rear-end',
      title: 'Do red light cameras cause more rear-end crashes?',
      subfields: ['3313'],
    },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Subject', value: 'Road safety' },
            { name: 'What the review says', value: expect.stringMatching(/crashes of 19%$/) },
            { name: 'Average effect', value: '+19%' },
            { name: 'Review', url: 'https://doi.org/10.1002/cl2.1091' },
          ],
        },
      },
    ],
    positions: [{ value: 'confirmed', original_word: 'increase in rear end crashes' }],
  });
});

it('tells no effect from too little evidence', () => {
  expect(factsOf('guenat-2023-light').positions).toMatchObject([{ value: 'not_replicated' }]);
  expect(factsOf('guenat-2023-noise').positions).toMatchObject([{ value: 'stated_open' }]);
});

it('takes the deciding words from the finding, and asks nothing twice', () => {
  for (const { native_id, fields } of records)
    expect(String(fields.finding), native_id).toContain(fields.word);
  const titles = records.map(({ title }) => title);
  expect(new Set(titles).size).toBe(titles.length);
});

it('names a subject we have for each result, and none of medicine', () => {
  for (const { native_id, fields } of records) {
    const code = String(fields.subfield);
    expect(placeOfCode(code), native_id).toBeTruthy();
    expect(isMedicalSubject(`subfields/${code}`), native_id).toBe(false);
    expect(isMedicalSubject(`fields/${code.slice(0, 2)}`), native_id).toBe(false);
  }
});

it('keeps apart a small effect, no clear one and a match that is not worth it', () => {
  const value = (id: string) => factsOf(id).positions[0]?.value;
  expect(value('filges-2018-class-size-reading')).toBe('confirmed');
  expect(value('filges-2018-class-size-mathematics')).toBe('inconclusive');
  expect(value('clinton-lisell-2024-matching')).toBe('mixed');
});

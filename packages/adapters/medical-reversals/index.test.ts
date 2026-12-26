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
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/medical-reversals/results/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: null,
  complete: true,
});

it('says what a trial overturned, and names the trial', () => {
  const record = records.find(({ native_id }) => native_id === 'herrera-perez-2019-354');
  if (!record) throw new Error('The question is missing');
  const facts = emitFacts(adapter, record);
  expect(facts).toMatchObject({
    page: {
      key: 'medical-reversal:herrera-perez-2019-354',
      title: 'Does ginkgo prevent dementia?',
    },
    positions: [{ value: 'not_replicated', original_word: 'reversal' }],
  });
  expect(JSON.stringify(facts.statements)).toContain('Ginkgo biloba for Prevention of Dementia');
});

it('takes the deciding words from the finding', () => {
  for (const { native_id, fields } of records)
    expect(String(fields.finding), native_id).toContain(fields.word);
});

it('asks nothing twice, and nothing about what to take', () => {
  const titles = records.map(({ title }) => title ?? '');
  expect(new Set(titles).size).toBe(titles.length);
  expect(titles.filter(asksWhatToTake)).toEqual([]);
});

it('puts each question under a subject we have', () => {
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});

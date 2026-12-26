import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'rules.json',
  url: 'packages/adapters/scheduling-theory/tables/rules.json',
  body: readFileSync(path.join(import.meta.dirname, 'tables/rules.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// The answer is one of three words, checked when the file is read.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('says in plain words what is known to be hard', () => {
  expect(factsOf('p2-cmax')).toMatchObject({
    page: {
      key: 'schedule-rule:p2-cmax',
      title: 'Is there a fast way to finish all jobs soonest on two identical machines?',
    },
    positions: [{ value: 'solved_unspecified', original_word: 'minimal NP-hard' }],
  });
});

it('gives an open problem the date of its table', () => {
  expect(factsOf('1-pi-p-ri-sum-witi').positions).toMatchObject([
    { value: 'stated_open', asserted_at: '2006-07-03' },
  ]);
});

it('asks every question once', () => {
  const titles = records.map(({ title }) => title);
  expect(new Set(titles).size).toBe(titles.length);
});

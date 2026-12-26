import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'knots.csv',
  url: 'packages/adapters/knotinfo/table/knots.csv',
  body: readFileSync(path.join(import.meta.dirname, 'table/knots.csv'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// A number is known or it is one of several. The table has no status word.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('gives the number of a knot where it is known', () => {
  expect(factsOf('3_1')).toMatchObject({
    page: {
      key: 'knot:3_1',
      title: 'How many times must the knot 3₁ pass through itself to come undone?',
      subfields: ['msc:57'],
    },
    positions: [{ value: 'solved_unspecified', original_word: '1' }],
  });
});

it('keeps a knot open while two numbers are possible', () => {
  expect(factsOf('10_11')).toMatchObject({
    statements: [
      { context_json: { facts: [{ value: 'The number is 2 or 3' }, {}, {}, {}, {}, {}] } },
    ],
    positions: [{ value: 'open', original_word: '[2,3]' }],
  });
});

it('has every knot of up to 12 crossings', () => {
  const counts = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(
    (crossings) => records.filter(({ fields }) => fields.crossings === crossings).length,
  );
  expect(counts).toEqual([1, 1, 2, 3, 7, 21, 49, 165, 552, 2176]);
});

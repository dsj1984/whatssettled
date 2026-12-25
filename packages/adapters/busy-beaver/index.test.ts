import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const read = (file: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', file), 'utf8');
const item = {
  name: 'holdouts.html',
  url: 'https://example.org/holdouts.html',
  body: read('holdouts.html'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('calls a value known when no machine is left', () => {
  expect(factsOf('5-2')).toMatchObject({
    page: { title: 'Busy beaver number for 5 states and 2 symbols', names: ['BB(5)'] },
    positions: [{ value: 'solved_unspecified', original_word: '0 holdouts' }],
  });
});

it('counts the machines that are left', () => {
  expect(factsOf('6-2').positions).toMatchObject([
    { value: 'open', original_word: '515 holdouts' },
  ]);
  // The table also gives a second count for this one.
  expect(factsOf('2-5').positions).toMatchObject([{ value: 'open', original_word: '35 holdouts' }]);
});

it('stops at a cell that is no count', () => {
  const body = item.body.replace('12,699,887', 'about 12 million');
  expect(() => readItem(adapter, { ...item, body })).toThrow('is no count');
});

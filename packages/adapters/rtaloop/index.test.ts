import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'summary.html',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/summary.txt'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// An unknown mark stops the run earlier than a word would, when the page is read.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('stops at a mark it does not know', () => {
  const body = item.body.replace('[Solved]', '[Withdrawn]');
  expect(() => adapter.parse({ ...item, body })).toThrow('Problem 3 is marked Withdrawn');
});

it('tells what is marked as solved from what is only on the list', () => {
  expect(records).toHaveLength(107);
  expect(factsOf('4')).toMatchObject({
    page: {
      key: 'rtaloop:4',
      title: 'Is it decidable whether a term is typable in the second-order λ 2 calculus?',
    },
    positions: [{ value: 'solved_unspecified', original_word: 'Solved' }],
  });
  expect(factsOf('97')).toMatchObject({
    page: { title: 'Is the word problem for the S-combinator decidable?' },
    statements: [{ body: null }],
    positions: [{ value: 'stated_open' }],
  });
});

it('opens no page for a task, or for a question that has an answer elsewhere', () => {
  for (const id of ['2', '3', '43', '90', '94', '103'])
    expect(factsOf(id), id).toMatchObject({ page: null, positions: [] });
  expect(records.filter(({ native_id }) => factsOf(native_id).page)).toHaveLength(58);
});

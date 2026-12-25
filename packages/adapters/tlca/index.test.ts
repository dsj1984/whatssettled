import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'list.html',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/list.txt'), 'utf8'),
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
  const body = item.body.replace('[SOLVED]', '[WITHDRAWN]');
  expect(() => adapter.parse({ ...item, body })).toThrow('Problem 1 is marked WITHDRAWN');
});

it('reads the question with its formulas, and whether it is marked as solved', () => {
  expect(records).toHaveLength(26);
  expect(factsOf('1')).toMatchObject({
    page: {
      key: 'tlca:1',
      title: 'Is there a direct proof of the confluence of β η-strong reduction?',
    },
    positions: [{ value: 'solved_unspecified', original_word: 'SOLVED' }],
  });
  expect(factsOf('17')).toMatchObject({
    page: { title: 'Can recursive types be defined in system F?' },
    statements: [{ body: null }],
    positions: [{ value: 'stated_open' }],
  });
});

it('opens no page for a task, or for a question that may have an answer', () => {
  for (const id of ['6', '8', '21', '26'])
    expect(factsOf(id), id).toMatchObject({ page: null, positions: [] });
  expect(records.filter(({ native_id }) => factsOf(native_id).page)).toHaveLength(13);
});

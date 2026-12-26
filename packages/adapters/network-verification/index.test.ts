import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: '2026.json',
  url: 'packages/adapters/network-verification/benchmarks/2026.json',
  body: readFileSync(path.join(import.meta.dirname, 'benchmarks/2026.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// The cases are counted, so there is no status word.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('is settled when every case has an answer, whatever it is', () => {
  expect(factsOf('acasxu-2023').positions).toMatchObject([
    {
      value: 'solved_unspecified',
      original_word: '139 of 186 cases proved safe, 47 shown to fail',
    },
  ]);
});

it('is settled in part when a case has no answer', () => {
  expect(factsOf('yolo-2023').positions).toMatchObject([{ value: 'partly_settled' }]);
});

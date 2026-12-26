import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'theorems.json',
  url: 'packages/adapters/metamath/theorems/theorems.json',
  body: readFileSync(path.join(import.meta.dirname, 'theorems/theorems.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// Everything in the library is proved, so there is no status word.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('links the proof of a theorem', () => {
  expect(factsOf('herons-formula')).toMatchObject({
    page: { key: 'named-theorem:herons-formula', opens: true },
    positions: [
      {
        original_word: 'proved in Metamath, as heron',
        source_url: 'https://us.metamath.org/mpeuni/heron.html',
      },
    ],
  });
});

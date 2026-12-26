import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'theorems.json',
  url: 'packages/adapters/isabelle-afp/theorems/theorems.json',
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

it('links the entry that proves a theorem', () => {
  expect(factsOf('fishers-inequality')).toMatchObject({
    page: { key: 'named-theorem:fishers-inequality', opens: true },
    positions: [
      {
        original_word: 'proved in Isabelle, as Fishers_Inequality',
        source_url: 'https://www.isa-afp.org/entries/Fishers_Inequality.html',
      },
    ],
  });
});

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'theorems.json',
  url: 'packages/adapters/math-comp/theorems/theorems.json',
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

it('adds a second proof to a page that another source opened', () => {
  expect(factsOf('Q909517')).toMatchObject({
    page: { key: 'theorem:Q909517', opens: 'alone' },
    positions: [
      {
        original_word: 'proved in Rocq, as Feit_Thompson',
        source_url: 'https://github.com/math-comp/odd-order/blob/master/theories/PFsection14.v',
      },
    ],
  });
});

it('says in our words what a theorem on a page of its own means', () => {
  expect(factsOf('eisensteins-criterion').page).toMatchObject({ opens: true });
});

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'overath-2025.csv',
  url: 'https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/designed-binders/results/overath-2025.csv',
  body: readFileSync(path.join(import.meta.dirname, 'results/overath-2025.csv'), 'utf8'),
  context: {},
};

function factsOf(id: string) {
  const record = readItem(adapter, item).find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// Every row is a target with a design that worked, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('says that a design worked, and how many did', () => {
  expect(factsOf('snake-neurotoxin')).toMatchObject({
    page: { title: 'Can a computer design a protein that sticks to a snake neurotoxin?' },
    positions: [{ value: 'confirmed', original_word: '7 designs bound' }],
  });
});

it('refuses a target that no design stuck to', () => {
  const body = item.body.replace(',7,', ',0,');
  expect(() => adapter.parse({ ...item, body })).toThrow('bound');
});

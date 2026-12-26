import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'networks.json',
  url: 'packages/adapters/steinlib/tables/networks.json',
  body: readFileSync(path.join(import.meta.dirname, 'tables/networks.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// Whether a length is proved was read when the tables were copied.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('settles a set when all its networks are solved', () => {
  expect(factsOf('es10fst')).toMatchObject({
    page: {
      key: 'cheapest-network:es10fst',
      title:
        'What is the cheapest way to join the marked points in the sets of 10 random points “ES10FST”?',
    },
    positions: [{ value: 'solved_unspecified', original_word: '15 of 15 optimal' }],
  });
});

it('lists what a set leaves open first', () => {
  expect(factsOf('puc')).toMatchObject({
    statements: [
      {
        context_json: {
          topic: {
            lists: [
              { name: 'Cheapest way not known there: 29' },
              { name: 'Cheapest way known: 21' },
            ],
          },
        },
      },
    ],
    positions: [{ value: 'stated_open' }],
  });
});

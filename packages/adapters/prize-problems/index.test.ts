import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'prizes.json',
  url: 'https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/prize-problems/prizes/prizes.json',
  body: readFileSync(path.join(import.meta.dirname, 'prizes', 'prizes.json'), 'utf8'),
  context: {},
};
const factsOf = Object.fromEntries(
  readItem(adapter, item).map((record) => [record.native_id, emitFacts(adapter, record)]),
);

describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('tells an award that was paid from one that waits', () => {
  expect(factsOf['prime-10000000']?.positions).toMatchObject([
    { value: 'proved', asserted_at: '2009-10-22' },
  ]);
  expect(factsOf['prime-100000000']?.positions).toMatchObject([{ value: 'stated_open' }]);
});

it('lists the RSA numbers on one page', () => {
  expect(factsOf['rsa-numbers']).toMatchObject({
    positions: [{ value: 'partly_settled' }],
    statements: [
      {
        context_json: {
          topic: { lists: [{ name: 'Not factored: 28' }, { name: 'Factored: 26' }] },
        },
      },
    ],
  });
});

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const name = 'scheffers-2011.json';
const item = {
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/rediscovered-species/lists/${name}`,
  body: readFileSync(path.join(import.meta.dirname, 'lists', name), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

// Being in the table is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('says when an animal was lost and when it was found', () => {
  const record = records.find(({ native_id }) => native_id === 'atelopus-varius');
  if (!record) throw new Error('The toad is missing');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: {
      key: 'lost-species:atelopus-varius',
      title: 'Has Atelopus varius, a lost amphibian, been found again?',
    },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Last seen before that', value: '1996' },
            { name: 'Found again', value: '2003' },
            { name: 'How it was lost' },
            { name: 'Listed in' },
          ],
        },
      },
    ],
    positions: [{ value: 'solved_unspecified', original_word: 'rediscovered, 2003' }],
  });
});

it('leaves out the bird whose rediscovery its own paper doubts', () => {
  expect(records).toHaveLength(350);
  expect(records.some(({ title }) => title === 'Campephilus principalis')).toBe(false);
});

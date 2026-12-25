import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const name = 'verkerk-2025.json';
const items = [
  {
    name,
    url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/grammar-universals/results/${name}`,
    body: readFileSync(path.join(import.meta.dirname, 'results', name), 'utf8'),
    context: {},
  },
];
const records = items.flatMap((item) => readItem(adapter, item));

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// Two yes-or-no results are the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('confirms a rule that passed both tests', () => {
  expect(factsOf('0489')).toMatchObject({
    page: {
      key: 'grammar-rule:0489',
      title: 'Do languages with subject-object-verb order have postpositions?',
      subfields: ['own:grammar'],
    },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'The whole claim', value: expect.stringMatching(/^Universal 4\. With/) },
            { name: 'Proposed by', value: 'Greenberg (1963)' },
            { name: 'Languages compared', value: '1,870' },
            { name: 'Found together more than by chance', value: 'Yes' },
            { name: 'Changed together over time', value: 'Yes' },
            { name: 'Postposition', value: expect.stringContaining('two years ago') },
          ],
        },
      },
    ],
    positions: [{ value: 'confirmed', original_word: 'supported', asserted_at: '2025-11-17' }],
  });
});

it('tells one test out of two from none', () => {
  expect(factsOf('0091').positions).toMatchObject([{ value: 'mixed' }]);
  expect(factsOf('0055').positions).toMatchObject([
    { value: 'not_replicated', original_word: 'not supported' },
  ]);
});

it('asks nothing twice', () => {
  const titles = records.map(({ title }) => title);
  expect(new Set(titles).size).toBe(titles.length);
});

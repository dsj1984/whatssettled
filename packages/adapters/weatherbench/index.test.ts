import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const name = 'fgn-2022.json';
const item = {
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/weatherbench/scores/${name}`,
  body: readFileSync(path.join(import.meta.dirname, 'scores', name), 'utf8'),
  context: {},
};

function factsOf(id: string, body = item.body) {
  const record = readItem(adapter, { ...item, body }).find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

/** The same test, with these errors for rain and snow instead. */
function withErrors(errors: Record<string, readonly [number, number]>): string {
  const test = JSON.parse(item.body);
  test.quantities['precipitation-24h'] = { ERA5: errors };
  return JSON.stringify(test);
}

// The scores are the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('says yes where the AI model had the smaller error every time', () => {
  expect(factsOf('sea-level-pressure')).toMatchObject({
    page: {
      title:
        'Can AI forecast the air pressure at sea level better than the leading physics-based model?',
      subfields: ['1902'],
    },
    statements: [
      {
        context_json: {
          facts: expect.arrayContaining([
            { name: '1 day ahead', value: '15% smaller error' },
            { name: '14 days ahead', value: '3% smaller error' },
            { name: 'Compared with', value: 'ERA5 and ECMWF analysis' },
          ]),
        },
      },
    ],
    positions: [
      {
        value: 'confirmed',
        original_word: 'lower CRPS in 10 of 10 comparisons',
        asserted_at: null,
      },
    ],
  });
});

it('tells a result that depends on the days ahead from a plain no', () => {
  const mixed = factsOf('precipitation-24h', withErrors({ 1: [2, 1], 5: [1, 2] }));
  expect(mixed.positions).toMatchObject([{ value: 'mixed' }]);
  const no = factsOf('precipitation-24h', withErrors({ 1: [2, 1] }));
  expect(no.positions).toMatchObject([{ value: 'not_replicated' }]);
});

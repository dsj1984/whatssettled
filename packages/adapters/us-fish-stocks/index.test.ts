import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// The tables of the report for 2025, copied once.
const item = {
  name: 'us-fish-stocks.json',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'lists/us-fish-stocks.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};
const linesOf = (id: string) =>
  (factsOf(id).statements[0]?.context_json.facts ?? []) as { name: string; value: string }[];
const answerOf = (id: string) => linesOf(id).find(({ name }) => name === 'The answer')?.value;

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: {
    ...item,
    body: item.body.replaceAll('"overfished": "Yes"', '"overfished": "Maybe"'),
  },
});

it('asks about each stock, and says where nobody knows', () => {
  expect(records).toHaveLength(483);
  expect(factsOf('red-snapper-gulf-of-america')).toMatchObject({
    page: { title: 'Is the stock of red snapper overfished (Gulf of America)?' },
    positions: [{ value: 'refuted', original_word: 'No - Rebuilding' }],
  });
  expect(answerOf('red-snapper-gulf-of-america')).toContain('not yet grown back');
  expect(factsOf('puerto-rico-parrotfish-unit-2')).toMatchObject({
    page: { title: 'Is the fish stock “Puerto Rico Parrotfish Unit 2” overfished?' },
    positions: [{ value: 'stated_open' }],
  });
  expect(answerOf('puerto-rico-parrotfish-unit-2')).toBeUndefined();
});

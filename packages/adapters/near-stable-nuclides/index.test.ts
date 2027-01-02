import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// The table of 2020, copied once. Only atoms found in nature whose decay is or would be very slow.
const item = {
  name: 'near-stable-nuclides.json',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'lists/near-stable-nuclides.json'), 'utf8'),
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

describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('tells an atom that was caught decaying from one that only could decay', () => {
  expect(factsOf('bi-209')).toMatchObject({
    page: { title: 'Is bismuth-209 radioactive?', subfields: ['3106'] },
    positions: [{ value: 'confirmed' }],
  });
  expect(answerOf('bi-209')).toBe(
    'Yes, but very slowly. Half of it decays in about 20.1 million trillion years',
  );
  expect(factsOf('pb-204').positions).toMatchObject([{ value: 'stated_open' }]);
});

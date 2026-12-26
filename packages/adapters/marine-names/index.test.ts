import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'results');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/marine-names/results/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const wordsByAnimal = new Map<string, unknown[]>();
for (const { native_id, fields } of records) {
  const [animal = ''] = native_id.split('/');
  wordsByAnimal.set(animal, [...(wordsByAnimal.get(animal) ?? []), fields.says]);
}

// Any word but "species" and "doubtful" names a species.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('gives each list its own say where the two do not agree', () => {
  const facts = records
    .filter((record) => record.fields.name === 'Tethisea mindoro')
    .map((record) => emitFacts(adapter, record));
  expect(facts).toHaveLength(2);
  expect(facts[0]?.page).toMatchObject({
    title: 'Is the crustacean Tethisea mindoro a species of its own?',
    subfields: ['own:marine-life'],
  });
  expect(facts[1]?.page).toEqual(facts[0]?.page);
  expect(facts[1]?.statements).toEqual(facts[0]?.statements);
  expect(facts.map(({ positions }) => positions[0])).toMatchObject([
    {
      value: 'refuted',
      original_word: 'Part of Tethisea indica',
      said_by: 'world-register-of-marine-species',
    },
    { value: 'confirmed', said_by: 'integrated-taxonomic-information-system' },
  ]);
});

it('leaves a name open that the register doubts', () => {
  const doubted = records.find((record) => record.fields.says === 'doubtful');
  if (!doubted) throw new Error('No name is in doubt');
  expect(emitFacts(adapter, doubted).positions).toMatchObject([{ value: 'stated_open' }]);
});

it('holds only animals that are in doubt or in dispute', () => {
  for (const [animal, words] of wordsByAnimal) {
    const inDispute = words.length === 2 && words.filter((word) => word === 'species').length === 1;
    expect(inDispute || (words.length === 1 && words[0] === 'doubtful'), animal).toBe(true);
  }
});

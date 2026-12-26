import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'results');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/marine-species/results/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const [first] = items;
if (!first) throw new Error('There are no lists');
const records = items.flatMap((item) => readItem(adapter, item));
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: { ...first, body: first.body.replaceAll('"accepted"', '"welcome"') },
  complete: true,
});

it('leaves open what the editors are still looking into, with their reason', () => {
  const record = records.find(({ fields }) => fields.name === 'Negaprion fronto');
  expect(factsOf(record?.native_id ?? '')).toMatchObject({
    page: { title: 'Is the shark Negaprion fronto a species of its own?' },
    statements: [
      {
        context_json: {
          facts: expect.arrayContaining([
            {
              name: 'Note by the register',
              value: 'synonym of Negaprion brevirostris or valid',
            },
          ]),
        },
      },
    ],
    positions: [{ value: 'stated_open', original_word: 'Under inquiry (taxon inquirendum)' }],
  });
});

it('gives each species a page of its own', () => {
  const keys = records.map((record) => emitFacts(adapter, record).page?.key);
  expect(new Set(keys).size).toBe(records.length);
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
});

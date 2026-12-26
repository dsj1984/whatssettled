import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'substances.json',
  url: 'https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/epa-iris/results/substances.json',
  body: readFileSync(path.join(import.meta.dirname, 'results/substances.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('A (Human carcinogen)', 'F (New)') },
  complete: true,
});

const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

it('asks whether a chemical causes cancer, on a page that other agencies can share', () => {
  expect(factsOf('1332-21-4')).toMatchObject({
    page: {
      key: 'carcinogen:1332-21-4',
      title: 'Can asbestos cause cancer in people?',
      subfields: ['2307'],
    },
    positions: [{ value: 'confirmed', original_word: 'A (Human carcinogen)' }],
  });
});

it('goes by the most dangerous way to take a chemical in, and names them all', () => {
  const { statements, positions } = factsOf('18540-29-9');
  expect(positions).toMatchObject([
    { value: 'confirmed', original_word: 'Carcinogenic to humans' },
  ]);
  expect(statements?.[0]?.context_json.facts).toEqual(
    expect.arrayContaining([
      { name: 'EPA rating, oral', value: 'Likely to be carcinogenic to humans' },
      { name: 'EPA rating, inhalation', value: 'Carcinogenic to humans' },
    ]),
  );
});

it('tells too little evidence from evidence of no danger', () => {
  expect(factsOf('67-64-1').positions).toMatchObject([{ value: 'stated_open' }]);
  expect(factsOf('25057-89-0').positions).toMatchObject([{ value: 'refuted' }]);
});

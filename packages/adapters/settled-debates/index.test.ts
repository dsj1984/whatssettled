import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'results');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/settled-debates/results/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const isPlace = (code: string) => /^msc:\d{2}$/.test(code) || placeOfCode(code) !== undefined;
const records = items.flatMap((item) => readItem(adapter, item));
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: null,
  complete: true,
});

it('says how a debate ended, in the words of the paper', () => {
  expect(factsOf('di-meo-2020-anti-markovnikov').positions).toMatchObject([{ value: 'confirmed' }]);
  expect(factsOf('boukouvala-2022-spongy-moth').page).toMatchObject({ subfields: ['own:animals'] });
});

it('says that a question of mathematics was proved or disproved, and by whose word', () => {
  expect(factsOf('boury-2025-rna-design')).toMatchObject({
    page: { subfields: ['msc:92'] },
    positions: [{ value: 'proved', tier: 'formal' }],
  });
  expect(factsOf('shutters-2013-r-states').positions).toMatchObject([{ value: 'disproved' }]);
});

it('leaves out what a paper says it has settled itself', () => {
  for (const { native_id, fields } of records)
    expect(String(fields.finding), native_id).not.toMatch(
      /\b(?:we|our) (?:\w+ ){0,3}(?:resolved|settled|solved)/i,
    );
});

it('takes the deciding words from the finding', () => {
  for (const { native_id, fields } of records)
    expect(String(fields.finding), native_id).toContain(fields.word);
});

it('asks nothing twice, and puts each question under a subject we have', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records)
    expect(isPlace(String(fields.subfield)), native_id).toBe(true);
});

it.each([
  ['saenen-2018-monty-hall', 'proved'],
  ['suntsova-2020-common-ancestor', 'confirmed'],
  ['chen-2025-malaria-vaccines', 'confirmed'],
  ['geoghegan-2020-mmr-autism', 'not_replicated'],
  ['li-2018-bicep2', 'not_replicated'],
  ['torrijos-muelas-2021-ten-percent', 'not_replicated'],
  ['wang-2025-lk-99', 'not_replicated'],
  ['williams-2024-perpetual-motion', 'not_replicated'],
])('answers a famous question, %s', (id, value) => {
  expect(factsOf(id).positions).toMatchObject([{ value }]);
});

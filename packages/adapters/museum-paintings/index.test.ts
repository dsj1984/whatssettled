import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const fileOf = (name: string) => ({
  name,
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'results', name), 'utf8'),
  context: {},
});
const item = fileOf('paintings.json');
const changed = fileOf('reattributed.json');
const records = [item, changed].flatMap((each) => readItem(adapter, each));
const factsOf = (title: string) => {
  const record = records.find((each) => each.title === title);
  if (!record) throw new Error(`${title} is missing`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, {
  fixtures: [item, changed],
  unknownStatus: { ...item, body: item.body.replace('"Possibly"', '"Perhaps"') },
});

it('leaves a painting open that a museum is not sure of', () => {
  expect(factsOf('Did Goya paint “Majas on a Balcony”?')).toMatchObject({
    positions: [{ value: 'stated_open' }],
  });
});

it('takes a name that a museum withdrew as answered', () => {
  expect(factsOf('Did John La Farge paint “Orange Branch”?')).toMatchObject({
    page: { key: 'painting:met-10028', subfields: ['1213'] },
    positions: [
      { value: 'solved_unspecified', original_word: 'Formerly attributed to John La Farge' },
    ],
  });
});

it('says who a museum names in place of the old name', () => {
  expect(factsOf('Did Giovanni Bellini paint “The Flight into Egypt”?')).toMatchObject({
    page: { key: 'painting:nga-32' },
    statements: [
      {
        body: 'The museum once gave this work to Giovanni Bellini. It now gives it to Vittore Carpaccio.',
      },
    ],
    positions: [{ value: 'solved_unspecified', original_word: 'Now given to Vittore Carpaccio' }],
  });
});

it('gives each its own title and its own page', () => {
  expect(new Set(records.map(({ native_id }) => native_id)).size).toBe(records.length);
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
});

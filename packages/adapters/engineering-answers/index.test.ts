import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'answers');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/engineering-answers/answers/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};
const buildings = items.find(({ name }) => name === 'building-tests.json');
if (!buildings) throw new Error('The building tests are missing');

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: { ...buildings, body: buildings.body.replace('"mixed"', '"withdrawn"') },
  complete: true,
});

it('passes on what a test in a building found', () => {
  expect(factsOf('us-gsa-variablespeed-maglev-chiller')).toMatchObject({
    page: { key: 'engineering-answer:us-gsa-variablespeed-maglev-chiller', subfields: ['2210'] },
    positions: [{ value: 'confirmed', original_word: 'overall energy savings of 42%' }],
    actors: [{ name: 'US General Services Administration', kind: 'organization' }],
  });
  expect(factsOf('us-gsa-poe-dc-distribution').positions).toMatchObject([{ value: 'mixed' }]);
});

it('says how a nuclear safety issue was resolved, and when the list says so', () => {
  expect(factsOf('us-nrc-issue-a-42')).toMatchObject({
    page: {
      title:
        'Do US nuclear plants need new safety rules about cracks in the pipes of boiling water reactors?',
      subfields: ['2104'],
    },
    positions: [
      {
        value: 'solved_unspecified',
        original_word: 'The Establishment of New Regulatory Requirements',
        asserted_at: '1996',
      },
    ],
  });
});

it('gives the year in which a prize was won, not the date of the list', () => {
  expect(factsOf('nasa-vascular-tissue')).toMatchObject({
    page: { subfields: ['2204'] },
    positions: [{ asserted_at: '2021' }],
  });
});

it('says that a greener way to make something works', () => {
  expect(factsOf('us-epa-soy-glue')).toMatchObject({
    page: { subfields: ['2507'] },
    positions: [{ value: 'confirmed', asserted_at: '2007' }],
  });
});

it('asks nothing twice, and takes the word of a finding from the finding', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records) {
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
    if (['us-gsa', 'us-epa'].includes(String(fields.agency_id)))
      expect(fields.quote, native_id).toContain(fields.word);
  }
});

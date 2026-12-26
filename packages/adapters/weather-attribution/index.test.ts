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
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/weather-attribution/answers/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};
const [first] = items;
if (!first) throw new Error('The answers are missing');

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: {
    ...first,
    body: first.body.replace(/"verdict": "\w+"/, '"verdict": "unheard-of"'),
  },
  complete: true,
});

it('tells a role of climate change, none, and too little to say apart', () => {
  const value = (id: string) => factsOf(`world-weather-attribution-${id}`).positions[0]?.value;
  expect(value('12367')).toBe('confirmed');
  expect(value('12434')).toBe('not_replicated');
  expect(value('12292')).toBe('mixed');
  expect(value('4209')).toBe('stated_open');
});

it('gives the day of the study, and links to it', () => {
  expect(factsOf('world-weather-attribution-12434')).toMatchObject({
    page: {
      title: 'Did climate change drive the drought in Fiji in late 2026?',
      subfields: ['own:extreme-weather'],
    },
    positions: [
      { original_word: 'driven by El Niño, not global warming', asserted_at: '2026-12-10' },
    ],
  });
});

it('asks nothing twice, and puts each question under a subject we have', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});

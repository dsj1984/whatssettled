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
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/road-safety/answers/${name}`,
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

it('reads the grade of a program', () => {
  expect(factsOf('us-nhtsa-license-suspension')).toMatchObject({
    page: { key: 'road-safety:us-nhtsa-license-suspension', subfields: ['own:road-safety'] },
    positions: [{ value: 'confirmed', asserted_at: '2023' }],
  });
  expect(factsOf('us-nhtsa-high-bac-sanctions').positions).toMatchObject([{ value: 'candidate' }]);
});

it('says how many estimates agree about a change to a road', () => {
  const { positions, statements } = factsOf('us-fhwa-raised-median');
  expect(positions).toMatchObject([{ value: 'confirmed', original_word: '0.714' }]);
  expect(JSON.stringify(statements)).toContain('3 estimates from 2 studies');
});

it('says yes about a road only where its middle estimate does', () => {
  for (const { native_id, title, fields } of records) {
    if (fields.agency_id !== 'us-fhwa' || !/^(?:found|likely)$/.test(String(fields.verdict)))
      continue;
    const isAboutMore = /more crashes/.test(title ?? '');
    expect(Number(fields.word) > 1, native_id).toBe(isAboutMore);
  }
});

it('asks nothing twice, and puts each question under a subject we have', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});

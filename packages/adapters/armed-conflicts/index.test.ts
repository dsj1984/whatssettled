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
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/armed-conflicts/answers/${name}`,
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

it('says how a war ended, and when', () => {
  expect(factsOf('ucdp-218-1-1948')).toMatchObject({
    page: {
      key: 'armed-conflict:ucdp-218-1-1948',
      title: 'How did the 1948 fighting between India and Pakistan over Kashmir end?',
      subfields: ['own:conflict'],
    },
    positions: [{ value: 'solved_unspecified', original_word: 'ceasefire' }],
  });
});

it('leaves a war open that is still fought', () => {
  expect(factsOf('ucdp-14129-1-2017')).toMatchObject({
    positions: [{ value: 'stated_open', original_word: 'still active in 2024' }],
  });
});

it('never calls a war over that flared up again without saying so', () => {
  const { page, statements } = factsOf('ucdp-218-1-1948');
  expect(page?.opens).toBe(true);
  expect(JSON.stringify(statements)).toContain('The same conflict flared up again in 1964');
});

it('asks nothing twice, and puts each question under a subject we have', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});

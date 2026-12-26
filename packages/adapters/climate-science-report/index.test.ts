import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'reports');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/climate-science-report/reports/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const [first] = items;
if (!first) throw new Error('The report is missing');

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: {
    ...first,
    body: first.body.replaceAll(/"grade": "[^"]+"/g, '"grade": "Doubtful"'),
  },
  complete: true,
});

const records = items.flatMap((item) => readItem(adapter, item));

it('keeps the rating of the report, and the sentence that it rates', () => {
  const record = records.find(({ native_id }) => native_id === 'river-floods');
  if (!record) throw new Error('river-floods is missing');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: { key: 'climate-science-report:river-floods' },
    statements: [{ body: expect.stringMatching(/have not established a significant connection/) }],
    positions: [{ value: 'assessed_medium', original_word: 'Medium confidence' }],
  });
});

it('asks each question once, in a subject we have', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});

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
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/music-manuscripts/answers/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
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

it('settles a name that RISM calls wrong, and gives the right composer', () => {
  const settled = records.filter(({ fields }) => fields.verdict === 'settled');
  expect(settled.length).toBeGreaterThan(400);
  for (const { native_id, fields } of settled)
    expect(fields.details, native_id).toMatchObject({
      'The answer': expect.stringMatching(/^No\. RISM gives it to .+\.$/),
    });
});

it('keeps a name that RISM doubts open', () => {
  const [open] = records.filter(({ fields }) => fields.verdict === 'open');
  if (!open) throw new Error('No doubtful name is left');
  expect(emitFacts(adapter, open).positions).toMatchObject([
    { value: 'stated_open', original_word: 'doubtful', said_by: 'rism' },
  ]);
});

it('asks nothing twice, and puts each question under a subject we have', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});

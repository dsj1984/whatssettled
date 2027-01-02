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
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/conservation-actions/answers/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const statusOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record).positions[0]?.value;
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

it('reads the category that the experts gave', () => {
  expect(statusOf('what-works-amphibians-833')).toBe('confirmed');
  expect(statusOf('what-works-land-mammals-2514')).toBe('candidate');
  expect(statusOf('what-works-land-mammals-2358')).toBe('mixed');
  expect(statusOf('what-works-forests-1267')).toBe('stated_open');
  expect(statusOf('what-works-amphibians-784')).toBe('unlikely');
  expect(statusOf('what-works-amphibians-746')).toBe('not_replicated');
});

it('files every rating under the verdict that its words name', () => {
  const verdicts = {
    found: /^beneficial/i,
    likely: /^likely to be beneficial/i,
    mixed: /^trade-offs?/i,
    open: /^unknown effectiveness/i,
    unlikely: /^unlikely/i,
    not_found: /^likely to be ineffective/i,
  };
  for (const { native_id, fields } of records)
    expect(String(fields.word), native_id).toMatch(
      verdicts[fields.verdict as keyof typeof verdicts],
    );
});

it('asks nothing twice, and puts each question under a subject we have', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, fields } of records)
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
});

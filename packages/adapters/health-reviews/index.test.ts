import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { asksWhatToTake, placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'results');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/health-reviews/results/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

// The verdict is one of a few values, checked when the file is read.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('takes the deciding words from the finding, and asks nothing twice', () => {
  for (const { native_id, fields } of records)
    expect(String(fields.finding), native_id).toContain(fields.word);
  const titles = records.map(({ title }) => title);
  expect(new Set(titles).size).toBe(titles.length);
});

it('gives a clear answer only where the review is highly certain', () => {
  for (const { native_id, fields } of records) {
    const [position] = emitFacts(
      adapter,
      records.find((each) => each.native_id === native_id) as (typeof records)[number],
    ).positions;
    const isClear = ['confirmed', 'not_replicated'].includes(position?.value ?? '');
    // A review can be highly certain of its numbers, and they can still point neither way.
    const isOpen = position?.value === 'inconclusive';
    expect(isClear || isOpen, native_id).toBe(fields.certainty === 'high');
  }
});

it('names a subject we have for each result, and has none about an amount', () => {
  for (const { native_id, title, fields } of records) {
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
    expect(asksWhatToTake(title ?? ''), native_id).toBe(false);
  }
});

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { isMedicalSubject, placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'results');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/computing-reviews/results/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// The verdict is one of four values, checked when the file is read.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('says what a review found, in its own words', () => {
  expect(factsOf('vaccaro-2024-overall')).toMatchObject({
    page: {
      key: 'computing-review:vaccaro-2024-overall',
      title: 'Do people and AI together do better than the better of the two alone?',
      subfields: ['1802'],
    },
    positions: [{ value: 'not_replicated', original_word: 'performed significantly worse' }],
  });
});

it('tells an effect, a small one and too little evidence apart', () => {
  const value = (id: string) => factsOf(id).positions[0]?.value;
  expect(value('ren-2026-confidence')).toBe('confirmed');
  expect(value('li-2025-load')).toBe('mixed');
  expect(value('cihodaru-2025-uncanny')).toBe('stated_open');
});

it('takes the deciding words from the finding, and asks nothing twice', () => {
  for (const { native_id, fields } of records)
    expect(String(fields.finding), native_id).toContain(fields.word);
  const titles = records.map(({ title }) => title);
  expect(new Set(titles).size).toBe(titles.length);
});

it('names a subject we have for each result, and none of medicine', () => {
  for (const { native_id, fields } of records) {
    const code = String(fields.subfield);
    // The rules of computing and AI have no words for what a review found.
    expect(placeOfCode(code)?.tier, native_id).toBe('empirical');
    expect(isMedicalSubject(`subfields/${code}`), native_id).toBe(false);
    expect(isMedicalSubject(`fields/${code.slice(0, 2)}`), native_id).toBe(false);
  }
});

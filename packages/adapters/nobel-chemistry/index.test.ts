import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { followsMedicalRules, placeOfSubfield } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { ENTRIES } from './names.ts';

const item = {
  name: 'page-00000.json',
  url: 'https://api.nobelprize.org/2.1/nobelPrizes',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/prizes.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

// A prize is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('finds every prize it has an entry for', () => {
  expect(records.map(({ native_id }) => native_id).sort()).toEqual(Object.keys(ENTRIES).sort());
});

it('writes no text where the rules for medicine hold', () => {
  const ruled = records.filter(({ native_id }) =>
    placeOfSubfield(ENTRIES[native_id]?.subfield ?? '')?.rows.some((row) =>
      followsMedicalRules(row.openalex_id),
    ),
  );
  expect(ruled.length).toBeGreaterThan(5);
  for (const { native_id, title, fields } of ruled) {
    expect(ENTRIES[native_id]?.question).toBeUndefined();
    expect(String(fields.motivation).toLowerCase()).toContain(title?.toLowerCase());
  }
});

it('leaves out structures that turned out to be wrong', () => {
  expect(records.filter(({ native_id }) => /^192[78]-/.test(native_id))).toEqual([]);
});

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { asksWhatToTake, placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'statements.json',
  url: 'https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/activity-guidelines/results/statements.json',
  body: readFileSync(path.join(import.meta.dirname, 'results/statements.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('"Strong"', '"Doubtful"') },
  complete: true,
});

const records = readItem(adapter, item);

it('rates the sentence of the panel, and not our question', () => {
  const record = records.find(({ native_id }) => native_id === 'sitting-death');
  if (!record) throw new Error('sitting-death is missing');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: {
      key: 'activity-guidelines:sitting-death',
      title: 'Is more time spent sitting linked to a higher risk of death?',
    },
    statements: [{ body: expect.stringMatching(/^Strong evidence demonstrates/) }],
    positions: [{ value: 'assessed_high', original_word: 'Strong' }],
  });
});

it('asks each question once, in a subject we have, and never about an amount', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, title, fields } of records) {
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
    expect(asksWhatToTake(`${title} ${fields.finding ?? ''}`), native_id).toBe(false);
  }
});

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { asksWhatToTake, placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'statements.json',
  url: 'https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/epa-lead/results/statements.json',
  body: readFileSync(path.join(import.meta.dirname, 'results/statements.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('"Causal"', '"Doubtful"') },
  complete: true,
});

const records = readItem(adapter, item);

it('leaves open what the evidence cannot answer', () => {
  const record = records.find(({ native_id }) => native_id === 'autoimmunity');
  if (!record) throw new Error('autoimmunity is missing');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: { key: 'epa-lead:autoimmunity', title: 'Does lead cause autoimmune disease?' },
    statements: [{ body: null }],
    positions: [{ value: 'stated_open', original_word: 'Inadequate' }],
  });
});

it('asks each question once, in a subject we have, and never about an amount', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, title, fields } of records) {
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
    expect(asksWhatToTake(`${title} ${fields.finding ?? ''}`), native_id).toBe(false);
  }
});

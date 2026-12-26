import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { asksWhatToTake, placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'statements.json',
  url: 'https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/ipbes/results/statements.json',
  body: readFileSync(path.join(import.meta.dirname, 'results/statements.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('"Well established"', '"Doubtful"') },
  complete: true,
});

const records = readItem(adapter, item);

it('rates what is established but incomplete lower', () => {
  const record = records.find(({ native_id }) => native_id === 'million-species');
  if (!record) throw new Error('million-species is missing');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: {
      key: 'ipbes:million-species',
      title: 'Are about one million species threatened with extinction?',
    },
    statements: [{ body: expect.stringMatching(/around 1 million are threatened/) }],
    positions: [{ value: 'assessed_medium', original_word: 'Established but incomplete' }],
  });
});

it('asks each question once, in a subject we have, and never about an amount', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, title, fields } of records) {
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
    expect(asksWhatToTake(`${title} ${fields.finding ?? ''}`), native_id).toBe(false);
  }
});

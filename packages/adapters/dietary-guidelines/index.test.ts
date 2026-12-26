import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { asksWhatToTake, placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'statements.json',
  url: 'https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/dietary-guidelines/results/statements.json',
  body: readFileSync(path.join(import.meta.dirname, 'results/statements.json'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('"Strong"', '"Doubtful"') },
  complete: true,
});

const records = readItem(adapter, item);

it('leaves open what the panel could not grade', () => {
  const record = records.find(({ native_id }) => native_id === 'pattern-children-diabetes');
  if (!record) throw new Error('pattern-children-diabetes is missing');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: {
      key: 'dietary-guidelines:pattern-children-diabetes',
      title: 'Is what children eat linked to type 2 diabetes?',
    },
    statements: [{ body: expect.stringMatching(/cannot be drawn/) }],
    positions: [{ value: 'stated_open', original_word: 'Grade not assignable' }],
  });
});

it('asks each question once, in a subject we have, and never about an amount', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { native_id, title, fields } of records) {
    expect(placeOfCode(String(fields.subfield)), native_id).toBeTruthy();
    expect(asksWhatToTake(`${title} ${fields.finding ?? ''}`), native_id).toBe(false);
  }
});

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'theorems.json',
  url: 'packages/adapters/mathlib/theorems/theorems.json',
  body: readFileSync(path.join(import.meta.dirname, 'theorems/theorems.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// Everything in the library is proved, so there is no status word.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('gives a well-known lemma a page with a sentence of ours', () => {
  expect(factsOf('zorns-lemma')).toMatchObject({
    page: { key: 'named-theorem:zorns-lemma', title: "Zorn's lemma", opens: true },
    statements: [{ context_json: { our_words: true } }],
    positions: [{ value: 'proved', original_word: 'proved in Lean, as zorn_le' }],
  });
});

it('adds its proof to the page of a theorem that another list has', () => {
  expect(factsOf('Q26708')).toMatchObject({
    page: { key: 'theorem:Q26708', opens: 'alone' },
    statements: [{ body: null }],
    positions: [
      {
        original_word: 'proved in Lean, as add_pow',
        source_url: expect.stringMatching(/^https:\/\/.*\/Mathlib\/.*\.html#add_pow$/),
      },
    ],
  });
});

it('says what each theorem states where no other source has its page', () => {
  for (const { native_id, fields } of records)
    expect(typeof fields.statement === 'string', native_id).toBe(!/^Q\d/.test(native_id));
});

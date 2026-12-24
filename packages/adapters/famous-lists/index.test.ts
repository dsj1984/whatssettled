import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// The numbers, names and years of the tables, without their prose, which has another license.
const PAGES = {
  hilbert: "Hilbert's_problems",
  smale: "Smale's_problems",
  thurston: "Thurston's_24_questions",
  simon: 'Simon_problems',
};
const items = Object.entries(PAGES).map(([file, name]) => ({
  name,
  url: `https://en.wikipedia.org/wiki/${name}`,
  body: readFileSync(path.join(import.meta.dirname, `fixtures/${file}.html`), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const factsOf = (id: string) => {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// Anything but a solved entry is passed over, so there is no word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null });

it('says who solved an entry and when, with the question in our words', () => {
  expect(factsOf('thurston-18')).toMatchObject({
    page: { key: 'problem-list:thurston-18', title: 'Virtually fibered conjecture' },
    statements: [{ context_json: { our_words: true } }],
    positions: [{ value: 'solved_unspecified', original_word: 'solved by Ian Agol, 2013' }],
  });
});

it('shares a page with the theorem that answers it', () => {
  const { page, statements } = factsOf('hilbert-10');
  expect(page).toMatchObject({ key: 'theorem:Q16251580', opens: 'alone' });
  expect(statements[0]?.identity_text).toBe('problem-list:hilbert-10');
});

it('keeps the parts of a problem and the two lists of Simon apart', () => {
  const ids = records.map(({ native_id }) => native_id);
  expect(ids).toEqual(expect.arrayContaining(['hilbert-18a', 'hilbert-18b', 'hilbert-18c']));
  expect(ids).toEqual(expect.arrayContaining(['simon-1984-1b', 'simon-2000-4']));
});

it('leaves out open entries and answers from the last few years', () => {
  expect(items[0]?.body).toContain('8th');
  expect(items[1]?.body).toContain('2026');
  const ids = records.map(({ native_id }) => native_id);
  expect(ids.filter((id) => /^(?:hilbert-[89]|smale-9|simon-1984-1a)/.test(id))).toEqual([]);
});

it('does not read another page', () => {
  expect(() =>
    adapter.parse({ name: 'Lists_of_problems', url: '', body: '', context: {} }),
  ).toThrow('is not one of the lists');
});

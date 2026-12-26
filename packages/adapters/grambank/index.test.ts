import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { topicOf } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { SUBJECTS } from './questions.ts';

const fixture = (name: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', name), 'utf8');

// Real rows for some languages and questions.
const item = {
  name: 'cldf/values.csv',
  url: 'https://github.com/grambank/grambank',
  body: fixture('values.csv'),
  context: {
    'cldf/parameters.csv': fixture('parameters.csv'),
    'cldf/languages.csv': fixture('languages.csv'),
    'cldf/codes.csv': fixture('codes.csv'),
  },
};
const records = readItem(adapter, item);

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}
const topicFor = (id: string) => topicOf(factsOf(id).statements[0]?.context_json ?? {});

// The answers are counted, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('lists the languages with each answer by family', () => {
  expect(factsOf('GB333').page).toMatchObject({
    key: 'grammar-question:GB333',
    title: 'Which languages count in tens?',
    names: ['GB333', 'Is there a decimal numeral system?'],
    subfields: ['own:grammar'],
  });
  expect(factsOf('GB333').positions).toMatchObject([
    { value: 'solved_unspecified', original_word: 'answered for 12 of 12 languages' },
  ]);
  const [yes, no] = topicFor('GB333')?.lists ?? [];
  expect(yes?.name).toBe('Yes: 11 languages');
  expect(yes?.entries.at(0)).toEqual({ name: 'Indo-European', text: 'English, French' });
  expect(yes?.entries.at(-1)).toEqual({ name: 'No known relatives', text: 'Abun, Basque' });
  expect(no).toEqual({
    name: 'No: 1 language',
    entries: [{ name: 'Indo-European', text: 'Hindi' }],
  });
});

it('says what each order of words is', () => {
  expect(topicFor('GB024')?.lists.map(({ name }) => name)).toEqual([
    'The number first: 9 languages',
    'The noun first: 3 languages',
  ]);
});

it('is settled in part while the answer for one language is not known', () => {
  expect(factsOf('GB020').positions).toMatchObject([
    { value: 'partly_settled', original_word: 'answered for 11 of 12 languages' },
  ]);
  expect(topicFor('GB020')?.lists.at(-1)?.name).toBe('Not known: 1 language');
});

it('explains a question without the links and marks of the source', () => {
  for (const { fields } of records) expect(String(fields.about)).not.toMatch(/\]\(|\*|\n/);
});

it('stops when a language is not in the table', () => {
  const context = { ...item.context, 'cldf/languages.csv': 'ID,Name,Family_name\nx,X,\n' };
  expect(() => readItem(adapter, { ...item, context })).toThrow('lists no language');
});

it('asks nothing twice, and in one line', () => {
  const titles = Object.values(SUBJECTS).flatMap((each) => Object.values(each));
  expect(titles).toHaveLength(195);
  expect(new Set(titles).size).toBe(titles.length);
  expect(titles.every((title) => title.endsWith('?') && title.length < 100)).toBe(true);
});

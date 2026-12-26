import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { ARTICLES } from './manifest.ts';
import { QUESTIONS } from './names.ts';

const fileOf = (list: string) =>
  `${list
    .replace('Category:', '')
    .replace(/[^A-Za-z]+/g, '-')
    .toLowerCase()}.html`;

// Names and links, without the prose, which has another license.
const items = Object.keys(QUESTIONS).map((list) => ({
  name: list,
  url: ARTICLES + list,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', fileOf(list)), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// Being in the category is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null });

it('finds everything that has a name here, once', () => {
  const ids = Object.values(QUESTIONS).flatMap(({ entries }) => Object.keys(entries));
  expect(records.map(({ native_id }) => native_id)).toEqual(ids);
  expect(new Set(ids).size).toBe(ids.length);
});

it('asks a problem of philosophy', () => {
  expect(factsOf('problem-of-evil')).toMatchObject({
    page: { key: 'culture:problem-of-evil', subfields: ['1211'] },
    positions: [{ value: 'stated_open', original_word: 'philosophical problem' }],
  });
});

it('says who made a forgery', () => {
  expect(factsOf('ossian')).toMatchObject({
    page: { subfields: ['1208'] },
    statements: [{ context_json: { facts: [{ name: 'The answer' }, { name: 'More about it' }] } }],
    positions: [{ value: 'solved_unspecified', original_word: 'literary forgery' }],
  });
});

it('settles who wrote a religious text', () => {
  expect(factsOf('donation-of-constantine')).toMatchObject({
    page: { key: 'culture:donation-of-constantine', subfields: ['1212'] },
    positions: [{ value: 'solved_unspecified', original_word: 'document forgery' }],
  });
});

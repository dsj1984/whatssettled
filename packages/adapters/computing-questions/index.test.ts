import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { ARTICLES } from './manifest.ts';
import { CATEGORY, ENTRIES, LIST } from './names.ts';

const FILES = { [LIST]: 'list.html', [CATEGORY]: 'category.html' };

// The entries we ask for, without the prose, which has another license.
const items = Object.entries(FILES).map(([list, file]) => ({
  name: list,
  url: ARTICLES + list,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', file), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

// Being on the list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('finds every entry, each under one name', () => {
  const ids = Object.values(ENTRIES).flatMap((entries) => Object.keys(entries));
  expect(records.map(({ native_id }) => native_id).sort()).toEqual(ids.sort());
  expect(new Set(records.map(({ title }) => title)).size).toBe(ids.length);
});

it('asks for a page in theoretical computer science, and links to the article', () => {
  const record = records.find(({ native_id }) => native_id === '3sum');
  if (!record) throw new Error('3SUM is missing');
  expect(record.url).toBe('https://en.wikipedia.org/wiki/3SUM');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: { key: 'question:3sum', subfields: ['msc:68'] },
    statements: [{ context_json: { our_words: true } }],
    positions: [{ tier: 'formal', value: 'stated_open', original_word: 'unsolved' }],
  });
});

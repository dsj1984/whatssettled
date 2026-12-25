import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { slugify } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { LIST } from './manifest.ts';
import { PROPOSALS } from './names.ts';

const item = {
  name: 'List_of_proposed_language_families',
  url: LIST,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/proposals.html'), 'utf8'),
  context: {},
};
const read = (body = item.body) => readItem(adapter, { ...item, body });

function factsOf(name: string, records = read()) {
  const record = records.find(({ title }) => title === name);
  if (!record) throw new Error(`${name} is missing`);
  return emitFacts(adapter, record);
}

// The section is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('finds every proposal that it has a question for', () => {
  const names = Object.keys(PROPOSALS);
  expect(read().map(({ title }) => title)).toEqual(names);
  expect(new Set(names.map(slugify)).size).toBe(names.length);
});

it('tells a proposal that is considered from one that most linguists reject', () => {
  expect(factsOf('Dene–Yeniseian')).toMatchObject({
    page: { key: 'language-proposal:dene-yeniseian', subfields: ['own:language-families'] },
    positions: [{ value: 'stated_open', original_word: 'under consideration' }],
  });
  expect(factsOf('Altaic')).toMatchObject({
    page: { title: 'Altaic language family' },
    positions: [{ value: 'discarded', original_word: 'widely rejected' }],
  });
});

it('keeps a proposal open that is also a branch of a rejected one', () => {
  expect(factsOf('Hokan').positions).toMatchObject([{ value: 'stated_open' }]);
});

it('drops a proposal that leaves the list', () => {
  const without = read(item.body.replaceAll('Karasuk', ''));
  expect(without.map(({ title }) => title)).not.toContain('Karasuk');
});

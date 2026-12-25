import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem, wikiPieces } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { ARTICLES } from './manifest.ts';
import { ENTRIES } from './names.ts';

// The entries we ask for, without the prose, which has another license.
const items = Object.keys(ENTRIES).map((list) => ({
  name: list,
  url: ARTICLES + list,
  body: readFileSync(
    path.join(import.meta.dirname, `fixtures/${list.replace(':', '_')}.html`),
    'utf8',
  ),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// Being on the list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('finds every entry, each under one name', () => {
  const ids = Object.values(ENTRIES).flatMap((entries) => Object.keys(entries));
  expect(new Set(ids).size).toBe(ids.length);
  expect(records.map(({ native_id }) => native_id).sort()).toEqual(ids.sort());
  const titles = records.map(({ title }) => title);
  expect(titles.filter((title, at) => titles.indexOf(title) !== at)).toEqual([]);
});

it('says that a question is listed as open, in the word of its list', () => {
  expect(factsOf('dark-matter')).toMatchObject({
    page: { key: 'question:dark-matter', subfields: ['own:cosmology'] },
    positions: [{ value: 'stated_open', original_word: 'unsolved' }],
  });
  expect(factsOf('voynich-manuscript')).toMatchObject({
    page: { key: 'script:voynich-manuscript' },
    positions: [{ value: 'stated_open', original_word: 'undeciphered' }],
  });
});

it('drops an entry that its list no longer holds', () => {
  const [physics] = items;
  if (!physics) throw new Error('There are no lists');
  const body = physics.body.replace('Dark matter: What is', 'The identity of');
  const left = adapter.parse({ ...physics, body }).map(({ native_id }) => native_id);
  expect(left).not.toContain('dark-matter');
  expect(left).toContain('dark-energy');
});

it('skips the table of contents and the notes', () => {
  const html =
    '<h2 id="A"><li>2.2 Quantum gravity</li><li>Quantum gravity: how?</li>' +
    '<h2 id="See_also"><li>Not an entry</li>';
  expect(wikiPieces(html).map(({ text }) => text)).toEqual(['#A', 'Quantum gravity: how?']);
});

it('reads the entries of a category, and links to the article of each', () => {
  const record = records.find(({ native_id }) => native_id === 'odd-radio-circles');
  expect(record?.url).toBe('https://en.wikipedia.org/wiki/Odd_radio_circle');
  expect(factsOf('odd-radio-circles').page?.subfields).toEqual(['own:space-signals']);
});

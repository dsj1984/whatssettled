import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter, authorOf, yearsOf } from './index.ts';

const items = ['decrypted', 'non-decrypted', 'partially-decrypted'].map((name) => ({
  name: `${name}.html`,
  url: `https://example.org/${name}`,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', `${name}.html`), 'utf8'),
  context: {},
}));
const [decrypted, unread] = items;
if (!decrypted || !unread) throw new Error('A fixture is missing');

describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: { ...unread, body: unread.body.replaceAll('Non-decrypted', 'Lost') },
});

it.each([
  [decrypted, 'solved_unspecified', 'Decrypted'],
  [unread, 'stated_open', 'Non-decrypted'],
])('gives each document a page among the coded documents', (item, value, word) => {
  const [record] = readItem(adapter, item);
  if (!record) throw new Error('There are no records');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: { key: `cipher:${record.native_id}`, subfields: ['own:coded-documents'] },
    positions: [{ value, original_word: word }],
  });
});

it('leaves out a key that is filed as if somebody had to read it', () => {
  const rows = decrypted.body.match(/data-key=/g)?.length ?? 0;
  expect(decrypted.body).toMatch(/>\s*Key\s*</);
  expect(readItem(adapter, decrypted)).toHaveLength(rows - 1);
});

it('says where a document is kept, without the name of its file', () => {
  const places = items
    .flatMap((item) => readItem(adapter, item))
    .map(({ fields }) => String(fields.place));
  for (const place of places) expect(place).not.toMatch(/[<>&]|,\S|[.,\s]$/);
});

it.each([
  ['1718 - ', '1718'],
  ['1704 - 1708', '1704–1708'],
  ['1628 - 1628', '1628'],
  ['-', null],
])('reads the years of "%s"', (text, years) => expect(yearsOf(text)).toBe(years));

it.each([
  ['Andrea Doria', 'Andrea Doria'],
  ['Gaspar Mendez de Haro, 7th Marques de Carpio (1629-1687)', 'Gaspar Mendez de Haro'],
  ['Hieronimo Sippomano?', null],
  ['Thomas ...', null],
  ['The Secretariat', null],
  ['', null],
])('reads the author of "%s"', (text, author) => expect(authorOf(text)).toBe(author));

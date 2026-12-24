import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// The two sections, without the column of comments, which is prose under another license.
const item = {
  name: 'List_of_conjectures',
  url: 'https://en.wikipedia.org/wiki/List_of_conjectures',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/list-of-conjectures.html'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const recordOf = (title: string) => {
  const record = records.find((each) => each.title === title);
  if (!record) throw new Error(`${title} is missing`);
  return record;
};

// The section is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('says who proved a conjecture and when, and joins it to its theorem', () => {
  expect(emitFacts(adapter, recordOf('Mordell conjecture'))).toMatchObject({
    page: { key: 'theorem:Q240950', names: ["Faltings's theorem"], subfields: ['msc:11'] },
    positions: [{ value: 'proved', original_word: 'proved by Gerd Faltings, 1983' }],
  });
  expect(emitFacts(adapter, recordOf("Wagner's conjecture")).positions[0]?.original_word).toBe(
    'proved by Neil Robertson and Paul D. Seymour, 1983 onwards',
  );
});

it('reads disproved conjectures, without what follows the name', () => {
  expect(emitFacts(adapter, recordOf('Hirsch conjecture'))).toMatchObject({
    page: { key: 'conjecture:hirsch-conjecture', subfields: ['msc:52'] },
    positions: [{ value: 'disproved', original_word: 'disproved' }],
  });
  expect(recordOf('Pólya conjecture').url).toBe(
    'https://en.wikipedia.org/wiki/P%C3%B3lya_conjecture',
  );
});

it('leaves out new proofs, and what was never a conjecture', () => {
  const titles = records.map(({ title }) => title);
  expect(item.body).toContain('Sendov');
  expect(titles).not.toContain("Sendov's conjecture");
  expect(titles).not.toContain('Atiyah conjecture');
});

it('links to the list when a conjecture has no article', () => {
  expect(recordOf('Guralnick–Thompson conjecture').url).toBe(adapter.manifest.homeUrl);
});

it('stops when a section is gone', () => {
  const body = item.body.replaceAll('Disproved_(no', 'Refuted_(no');
  expect(() => adapter.parse({ ...item, body })).toThrow('has no section');
});

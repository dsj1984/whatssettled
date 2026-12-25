import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// The section, without its prose, which has another license.
const item = {
  name: 'Decipherment',
  url: 'https://en.wikipedia.org/wiki/Decipherment',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/decipherment.html'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const titles = records.map(({ title }) => title);
const factsOf = (title: string) => {
  const record = records.find((each) => each.title === title);
  if (!record) throw new Error(`${title} is missing`);
  return emitFacts(adapter, record);
};

// The section is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('says who read a script first, and when', () => {
  expect(factsOf('Linear B')).toMatchObject({
    page: {
      key: 'script:linear-b',
      title: 'Decipherment of Linear B',
      subfields: ['own:writing-systems'],
    },
    positions: [
      {
        value: 'solved_unspecified',
        original_word: 'deciphered by Michael Ventris, John Chadwick, and Alice Kober, 1952',
      },
    ],
  });
});

it('takes the full name from the article, and two scripts from one row', () => {
  expect(titles).toContain('Maya script');
  expect(titles).toContain('Brahmi');
  expect(titles).toContain('Kharosthi');
});

it('leaves out what the list calls disputed or unfinished, and recent work', () => {
  expect(item.body).toContain('Linear_Elamite');
  for (const name of ['Linear Elamite', 'Cipher runes', 'Libyco-Berber']) {
    expect(titles).not.toContain(name);
  }
});

it('stops when the section is gone', () => {
  const body = item.body.replaceAll('id="Timeline_of_decipherments"', 'id="Other"');
  expect(() => adapter.parse({ ...item, body })).toThrow('has no section');
});

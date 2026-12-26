import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { ARTICLES, FOUND, LOST } from './manifest.ts';

const FILES: Readonly<Record<string, string>> = {
  [LOST[0]]: 'lost-films.html',
  [LOST[1]]: 'silent-1910.html',
  [LOST[2]]: 'silent-1915.html',
  [LOST[3]]: 'silent-1920.html',
  [LOST[4]]: 'silent-1925.html',
  [FOUND]: 'rediscovered-films.html',
};

// Names, years, directors and links, without the prose, which has another license.
const films = {
  name: 'films',
  url: ARTICLES + FOUND,
  body: '',
  context: Object.fromEntries(
    Object.entries(FILES).map(([list, file]) => [
      list,
      readFileSync(path.join(import.meta.dirname, 'fixtures', file), 'utf8'),
    ]),
  ),
};
const records = readItem(adapter, films);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// The list is the status, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [films], unknownStatus: null });

it('asks for a copy of a lost film', () => {
  expect(factsOf('red-hot-rhythm-1929')).toMatchObject({
    page: {
      key: 'lost-film:red-hot-rhythm-1929',
      title: 'Is there a copy of the film “Red Hot Rhythm” (1929)?',
      subfields: ['own:film'],
    },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Year', value: '1929' },
            { name: 'Director', value: 'Leo McCarey' },
            { name: 'More about it' },
          ],
        },
      },
    ],
    positions: [{ value: 'stated_open', original_word: 'lost film' }],
  });
});

it('says that a film turned up', () => {
  expect(factsOf('ham-and-eggs-at-the-front-1927')).toMatchObject({
    positions: [{ value: 'solved_unspecified', original_word: 'rediscovered film' }],
  });
});

it('keeps the page of a film that moves to the list of those found', () => {
  const [row = ''] =
    /<tr>.*Red Hot Rhythm.*<\/tr>/.exec(Object.values(films.context).join('\n')) ?? [];
  const found = `${films.context[FOUND]}<table class="wikitable">${row}</table>`;
  const after = readItem(adapter, { ...films, context: { ...films.context, [FOUND]: found } });
  expect(after).toHaveLength(records.length);
  expect(after.find(({ native_id }) => native_id === 'red-hot-rhythm-1929')?.fields).toMatchObject({
    status: 'rediscovered film',
  });
});

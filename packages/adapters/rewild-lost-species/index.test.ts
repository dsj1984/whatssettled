import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { WANTED_URL } from './manifest.ts';

// The headings and the lines with labels of both pages, as they were on 2026-12-25.
const page = (name: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', `${name}.html`), 'utf8');
const item = {
  name: 'lost-species',
  url: WANTED_URL,
  body: page('most-wanted'),
  context: { found: page('found') },
};
const records = readItem(adapter, item);
const recordOf = (id: string, from = records) => {
  const record = from.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return record;
};

// The list that a species stands on is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('reads a species that nobody has found yet', () => {
  expect(emitFacts(adapter, recordOf('pink-headed-duck'))).toMatchObject({
    page: {
      key: 'lost-species:pink-headed-duck',
      title: 'Has the Pink-headed Duck been found again?',
      names: ['Pink-headed Duck', 'Rhodonessa caryophyllacea'],
    },
    statements: [
      {
        context_json: {
          facts: [{ name: 'Scientific name' }, { name: 'Last seen', value: '1949' }],
        },
      },
    ],
    positions: [{ value: 'stated_open', original_word: 'most wanted' }],
  });
});

it('reads one that was found', () => {
  expect(emitFacts(adapter, recordOf('wallaces-giant-bee'))).toMatchObject({
    page: { title: "Has Wallace's Giant Bee been found again?" },
    positions: [{ value: 'solved_unspecified', original_word: 'found' }],
  });
});

it('counts a species on both lists as found', () => {
  const both = readItem(adapter, { ...item, body: item.body + page('found') });
  expect(both).toHaveLength(records.length);
  expect(recordOf('wallaces-giant-bee', both).fields.status).toBe('found');
});

it('takes no facts that the page gives to two animals', () => {
  expect(recordOf('santa-marta-sabrewing').fields).toMatchObject({
    species: null,
    years_lost: null,
  });
});

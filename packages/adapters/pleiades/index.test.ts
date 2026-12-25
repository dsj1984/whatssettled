import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { isLost, questionAbout } from './places.ts';

const read = (file: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', file), 'utf8');
const item = {
  name: 'places.csv',
  url: 'https://example.org/places.csv',
  body: read('places.csv'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// Every place we take is filed as "unlocated", so there is no word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('asks where a place was, and repeats what is known', () => {
  const [first] = records;
  if (!first) throw new Error('There are no records');
  expect(factsOf(first.native_id)).toMatchObject({
    page: { key: `ancient-place:${first.native_id}`, subfields: ['own:lost-places'] },
    statements: [{ context_json: { facts: [{ name: 'What Pleiades says' }] } }],
    positions: [{ value: 'stated_open', original_word: 'unlocated' }],
  });
});

const lost = {
  types: ['unlocated', 'settlement'],
  description: 'A town of the Aequi, now unlocated.',
  precision: 'unlocated',
};

it('takes a place whose own description says that nobody knows', () => {
  expect(isLost(lost)).toBe(true);
});

it.each([
  ['is found', { types: ['settlement'] }],
  ['is drawn as a precise point', { precision: 'precise' }],
  ['is a people', { types: ['unlocated', 'people'] }],
  ['does not say so', { description: 'The tomb of Iulia in the Campus Martius.' }],
  ['is a bare name', { description: 'An ancient place, cited: BAtlas 62 unlocated Abrostola' }],
  [
    'has a stock sentence',
    {
      description:
        'An ancient island or island group, attested by literary or documentary sources, whose precise location cannot be determined today',
    },
  ],
])('leaves out one that %s', (_, change) => expect(isLost({ ...lost, ...change })).toBe(false));

it.each([
  ['Asopos (river)', 'Where was the river Asopos?', 'Asopos'],
  ['*Gabuleum', 'Where was Gabuleum?', 'Gabuleum'],
  [
    'Sanctuary of Apollo (Cumae)',
    'Where was the Sanctuary of Apollo (Cumae)?',
    'Sanctuary of Apollo (Cumae)',
  ],
])('asks about %s', (entry, title, name) => {
  expect(questionAbout(entry)).toEqual({ title, name });
});

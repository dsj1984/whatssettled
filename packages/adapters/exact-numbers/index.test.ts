import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { PAGES } from './manifest.ts';

const read = (name: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', name), 'utf8');

const FILES = {
  ramsey: 'ramsey.html',
  sorting: 'sorting-network.html',
  ruler: 'golomb-ruler.html',
  kissing: 'kissing-number.html',
} as const;
const items = Object.entries(PAGES).map(([kind, url]) => ({
  name: kind,
  url,
  body: read(FILES[kind as keyof typeof FILES]),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// Two bounds are the same number or they are not, so there is no status word.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

const wordOf = (id: string) => {
  const [position] = factsOf(id).positions;
  return `${position?.value} ${position?.original_word}`;
};

it('reads the four tables, each laid out in its own way', () => {
  expect(wordOf('ramsey-4-5')).toBe('solved_unspecified 25');
  expect(wordOf('ramsey-5-5')).toBe('open 43–46');
  expect(wordOf('sorting-12')).toBe('solved_unspecified 39');
  expect(wordOf('sorting-13')).toBe('open 43–45');
  expect(wordOf('sorting-32')).toBe('open 135–185');
  expect(wordOf('kissing-3')).toBe('solved_unspecified 12');
  expect(wordOf('kissing-5')).toBe('open 40–44');
  expect(wordOf('ruler-28')).toBe('solved_unspecified 585');
});

it('asks in plain words, and dates a proof', () => {
  expect(factsOf('ramsey-5-5').page?.title).toBe(
    'How many guests make sure that 5 all know each other or 5 are all strangers?',
  );
  expect(factsOf('ruler-27').positions[0]?.asserted_at).toBe('2014');
});

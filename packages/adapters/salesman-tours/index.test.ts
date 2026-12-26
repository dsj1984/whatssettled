import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { PAGES } from './manifest.ts';

const read = (name: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', name), 'utf8');

// The pages leave some tags open, so they are not kept as HTML.
const items = Object.entries(PAGES).map(([name, url]) => ({
  name: `${name}.html`,
  url,
  body: read(`${name}.txt`),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// A tour is proved to be the shortest or it is not. The pages have no other word.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null });

it('says which tour is the shortest', () => {
  expect(factsOf('sw24978')).toMatchObject({
    page: {
      key: 'salesman-tour:sw24978',
      title: 'What is the shortest round trip through 24,978 cities in Sweden?',
    },
    positions: [{ value: 'solved_unspecified', original_word: 'Optimal' }],
  });
});

it('gives the best tour and the bound where the proof is missing', () => {
  expect(factsOf('ch71009')).toMatchObject({
    statements: [
      {
        context_json: {
          facts: [{ name: 'Best known so far' }, { name: 'What no round trip can beat' }, {}],
        },
      },
    ],
    positions: [{ value: 'open' }],
  });
});

it('reads all six drawings and the tours with a page of their own', () => {
  const of = (kind: string) => records.filter(({ fields }) => fields.kind === kind);
  expect(of('drawings')).toHaveLength(6);
  expect(of('own-page')).toHaveLength(8);
  expect(factsOf('mona-lisa100K').page?.title).toBe(
    'What is the shortest line that draws the Mona Lisa through 100,000 points?',
  );
});

it('stops at a country it does not know', () => {
  const [countries] = items;
  const changed = { ...countries, body: countries?.body.replaceAll('sw24978', 'xx24978') };
  expect(() => readItem(adapter, changed as (typeof items)[number])).toThrow('xx24978');
});

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { TABLE } from './manifest.ts';

const items = [
  {
    name: 'languages.csv',
    url: TABLE,
    body: readFileSync(path.join(import.meta.dirname, 'fixtures/languages.csv'), 'utf8'),
    context: {},
  },
];
const records = items.flatMap((item) => readItem(adapter, item));

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// Its place in the table is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null });

it('counts a family as confirmed, with the number of its languages', () => {
  expect(factsOf('ural1272')).toMatchObject({
    page: {
      key: 'languages:ural1272',
      title: 'Do the Uralic languages come from one common ancestor?',
      subfields: ['own:language-families'],
    },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'What “family” means' },
            { name: 'Languages', value: '4' },
            { name: 'Where', value: 'Eurasia' },
          ],
        },
      },
    ],
    positions: [{ value: 'confirmed', original_word: 'family' }],
  });
});

it('names the part of the world the same way for a family and for a single language', () => {
  const areas = ['ural1272', 'basq1248'].map(
    (id) => records.find(({ native_id }) => native_id === id)?.fields.area,
  );
  expect(areas).toEqual(['Eurasia', 'Eurasia']);
});

it('counts a language without a known relative as open', () => {
  expect(factsOf('basq1248')).toMatchObject({
    page: { title: 'Is Basque related to any other known language?' },
    statements: [
      {
        context_json: {
          facts: [{ name: 'What “isolate” means' }, { name: 'Where', value: 'Spain, France' }],
        },
      },
    ],
    positions: [{ value: 'stated_open', original_word: 'isolate' }],
  });
});

it('counts a language that is too little known as open', () => {
  expect(factsOf('pict1238')).toMatchObject({
    page: { title: 'Which language family does Pictish belong to?' },
    positions: [{ value: 'stated_open', original_word: 'unclassifiable' }],
  });
});

it('gives no page to drawers that are no families, dialects, members or secret vocabularies', () => {
  const ids = records.map(({ native_id }) => native_id);
  for (const id of ['uncl1493', 'sign1238', 'unat1236', 'pung1239', 'hung1274', 'pola1249'])
    expect(ids).not.toContain(id);
});

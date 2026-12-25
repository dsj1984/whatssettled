import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { ARTICLES, ELEMENTS, MOLECULES } from './manifest.ts';

const FILES = { [ELEMENTS]: 'elements.html', [MOLECULES]: 'molecules.html' };

// Names, years and links, without the prose, which has another license.
const items = Object.entries(FILES).map(([list, file]) => ({
  name: list,
  url: ARTICLES + list,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', file), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const ids = records.map(({ native_id }) => native_id);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// Being on the list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null });

it('takes each claimed element once, and no placeholder or real element', () => {
  expect(ids.filter((id) => id.startsWith('element-'))).toHaveLength(38);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids).not.toContain('element-eka-caesium');
  expect(ids).not.toContain('element-muriaticum');
});

it('says what a false element really was', () => {
  expect(factsOf('element-coronium')).toMatchObject({
    page: {
      key: 'chemistry:element-coronium',
      title: 'Is coronium a chemical element?',
      subfields: ['1604'],
    },
    statements: [
      {
        body: 'Did the discovery of coronium claimed in 1869 find a new chemical element?',
        context_json: {
          facts: [
            { name: 'The actual element', value: 'Iron' },
            { name: 'Claimed in', value: '1869' },
            { name: 'Claimed by', value: 'Charles Augustus Young and William Harkness' },
            { name: 'More about it', url: 'https://en.wikipedia.org/wiki/Coronium' },
          ],
        },
      },
    ],
    positions: [{ value: 'discarded', original_word: 'misidentified' }],
  });
});

it('asks about every molecule that nobody has confirmed in space', () => {
  expect(ids.filter((id) => id.startsWith('molecule-'))).toHaveLength(15);
  expect(factsOf('molecule-naphthalene-cation')).toMatchObject({
    page: { title: 'Is there a naphthalene cation between the stars?' },
    statements: [{ context_json: { facts: [{ name: 'Formula', value: 'C10H8⁺' }, {}] } }],
  });
  expect(factsOf('molecule-glycine')).toMatchObject({
    page: { title: 'Is there glycine between the stars?', subfields: ['1607'] },
    statements: [{ context_json: { facts: [{ name: 'Formula', value: 'H2NCH2COOH' }, {}] } }],
    positions: [{ value: 'stated_open', original_word: 'Unconfirmed' }],
  });
});

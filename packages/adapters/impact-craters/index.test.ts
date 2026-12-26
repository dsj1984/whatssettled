import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { ARTICLES, POSSIBLE } from './manifest.ts';

// Names, places, sizes and links, without the prose, which has another license.
const item = {
  name: 'structures.json',
  url: ARTICLES + POSSIBLE,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', 'structures.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// Which list it stands in is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('tells a confirmed crater from a possible one', () => {
  expect(factsOf('chicxulub')).toMatchObject({
    page: { key: 'impact-crater:chicxulub', title: 'Is Chicxulub (Mexico) an impact crater?' },
    positions: [{ value: 'confirmed', original_word: 'confirmed' }],
  });
  expect(factsOf('silverpit')).toMatchObject({
    page: { title: 'Is Silverpit (Atlantic Ocean) an impact crater?' },
    positions: [{ value: 'stated_open', original_word: 'possible' }],
  });
});

it('counts a crater of both lists once, as confirmed', () => {
  const ids = records.map(({ native_id }) => native_id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(factsOf('rochechouart').positions).toMatchObject([{ value: 'confirmed' }]);
  expect(ids).not.toContain('38th-parallel-structures');
});

it('reads a size that is padded with zeros, and a row without a place', () => {
  const size = (id: string) => records.find(({ native_id }) => native_id === id)?.fields;
  expect(size('dalgaranga')).toMatchObject({ diameter: '0.024' });
  expect(size('hickman')).toMatchObject({ diameter: '0.26', place: null, country: null });
});

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter, askWhether } from './index.ts';
import { manifest } from './manifest.ts';

// Names, years and links, without the prose, which has another license.
const list = {
  name: 'list',
  url: manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', 'list.html'), 'utf8'),
  context: {},
};
const records = readItem(adapter, list);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// Being on the list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [list], unknownStatus: null });

it('says that an island is not there', () => {
  expect(factsOf('bermeja')).toMatchObject({
    page: {
      key: 'phantom-island:bermeja',
      title: 'Is Bermeja, reported in 1539, really there?',
      subfields: ['3305'],
    },
    positions: [{ value: 'solved_unspecified', original_word: 'phantom island' }],
  });
});

it('leaves out myths, rocks without a name, and islands with no year and no article', () => {
  const ids = records.map(({ native_id }) => native_id);
  for (const id of ['atlantis', 'thule', 'arthur-island', 'unnamed-rock'])
    expect(ids).not.toContain(id);
});

it.each([
  ['Bermeja', 'Is Bermeja really there?'],
  ['Isle of Demons', 'Is the Isle of Demons really there?'],
  ['Nimrod Islands', 'Are the Nimrod Islands really there?'],
  ['Los Jardines', 'Are Los Jardines really there?'],
])('asks about %s', (name, question) => expect(askWhether(name, null)).toBe(question));

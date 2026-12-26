import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter, shipInWords } from './index.ts';
import { ARTICLES } from './manifest.ts';
import { QUESTIONS, SHIPS, TREASURE_QUESTIONS, TREASURES } from './names.ts';

const FILES: Readonly<Record<string, string>> = {
  [SHIPS]: 'ships.html',
  [TREASURES]: 'treasures.html',
  'Category:Works_of_uncertain_authorship': 'works-of-uncertain-authorship.html',
  'Category:Authorship_debates': 'authorship-debates.html',
  'Category:Archaeological_controversies': 'archaeological-controversies.html',
  'Category:Archaeological_forgeries': 'archaeological-forgeries.html',
};

// Names, years and links, without the prose, which has another license.
const items = Object.entries(FILES).map(([list, file]) => ({
  name: list,
  url: ARTICLES + list,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', file), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const idsOf = (list: string) =>
  records.filter(({ fields }) => fields.list === list).map(({ native_id }) => native_id);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// Being on the list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null });

it('finds everything that has a name here', () => {
  for (const [list, { entries }] of Object.entries(QUESTIONS))
    expect(idsOf(list)).toEqual(Object.keys(entries));
  expect(idsOf(TREASURES)).toEqual(Object.keys(TREASURE_QUESTIONS).map((id) => `treasure-${id}`));
});

it('takes ships once, and none lost in our time', () => {
  const ships = idsOf(SHIPS);
  expect(ships.length).toBeGreaterThan(150);
  expect(ships.filter((id) => id === 'ship-le-griffon-1679')).toHaveLength(1);
  expect(ships.filter((id) => Number(id.slice(-4)) > 1976)).toEqual([]);
});

it('asks where a ship is', () => {
  expect(factsOf('ship-ss-waratah-1909')).toMatchObject({
    page: {
      key: 'lost:ship-ss-waratah-1909',
      title: 'Where is SS Waratah, lost in 1909?',
      subfields: ['own:lost-things'],
    },
    positions: [{ value: 'stated_open', original_word: 'missing' }],
  });
});

it('gives the answer about a forgery', () => {
  expect(factsOf('piltdown-man')).toMatchObject({
    page: { key: 'question:piltdown-man', subfields: ['own:doubtful-finds'] },
    statements: [{ context_json: { facts: [{ name: 'The answer' }, { name: 'More about it' }] } }],
    positions: [{ value: 'solved_unspecified', original_word: 'archaeological forgery' }],
  });
});

it('drops a treasure that turns out to be a legend', () => {
  const list = items.find(({ name }) => name === TREASURES);
  if (!list) throw new Error('The treasures are missing');
  const body = list.body.replaceAll('<td>Confirmed</td>', '<td>Legend</td>');
  expect(readItem(adapter, { ...list, body })).toEqual([]);
});

it.each([
  ['Jutland', 'the Jutland'],
  ['HMS York', 'HMS York'],
  ['U-47', 'U-47'],
  ['Le Griffon', 'Le Griffon'],
])('names the ship %s', (name, words) => expect(shipInWords(name)).toBe(words));

it('says what the museum of a disputed painting writes', () => {
  const record = records.find(({ native_id }) => native_id === 'polish-rider-author');
  if (!record) throw new Error('The Polish Rider is missing');
  expect(emitFacts(adapter, record).statements[0]?.context_json).toMatchObject({
    facts: [
      { name: 'What its museum says', value: expect.stringContaining('By Rembrandt') },
      { name: 'Studies of the painting' },
      { name: 'More about it' },
    ],
  });
});

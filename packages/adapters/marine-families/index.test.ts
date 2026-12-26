import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, type FetchContext, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { topicOf } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// All families of starfish, as GBIF gave them on 2026-12-26.
const item = {
  name: 'families.json',
  url: 'https://www.gbif.org/dataset/2d59e5db-57ad-41ff-97d6-11f5fb264527',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', 'starfish.json'), 'utf8'),
  context: {},
};

const taxon = (id: number) => `urn:lsid:marinespecies.org:taxname:${id}`;
const family = (key: number, canonicalName?: string) => ({
  key,
  ...(canonicalName ? { canonicalName } : {}),
  taxonID: taxon(key),
  order: 'Exemplida',
  class: 'Exemplea',
  phylum: 'Exempla',
});
const register = {
  families: [
    {
      ...family(1, 'Exemplidae'),
      vernacularNames: [
        { vernacularName: 'Beispiele', language: 'deu' },
        { vernacularName: 'examples', language: 'eng' },
      ],
    },
    family(2, 'Certidae'),
    family(3, 'Emptidae'),
    family(4),
  ],
  species: { '1': 1204, '2': 1, '4': 9 },
  doubts: [
    { scientificName: 'Exemplum b', taxonID: taxon(12), taxonomicStatus: 'DOUBTFUL', familyKey: 1 },
    { scientificName: 'Exemplum a', taxonID: taxon(11), taxonomicStatus: 'DOUBTFUL', familyKey: 1 },
    { scientificName: 'Exemplum c', taxonID: taxon(13), taxonomicStatus: 'ACCEPTED', familyKey: 1 },
  ],
};
const records = readItem(adapter, { ...item, body: JSON.stringify(register) });
const facts = records.map((record) => emitFacts(adapter, record));

// The words for a name in doubt are checked where the answers are read.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('counts the species of a family and lists only the names in doubt', () => {
  expect(facts[0]).toMatchObject({
    page: {
      key: 'marine-family:1',
      title: 'Which marine species are in the family Exemplidae (examples)?',
      names: ['Exemplidae', 'examples'],
      subfields: ['own:marine-life'],
    },
    positions: [
      { value: 'partly_settled', original_word: '1,201 species accepted, 3 names in doubt' },
    ],
  });
  expect(topicOf(facts[0]?.statements[0]?.context_json ?? {})?.lists).toEqual([
    {
      name: 'Nobody can tell which species is meant: 2 names',
      entries: [
        { name: 'Exemplum a', at: '11' },
        { name: 'Exemplum b', at: '12' },
      ],
    },
    {
      name: 'Experts still have to look into it: 1 name',
      entries: [{ name: 'Exemplum c', at: '13' }],
    },
  ]);
});

it('calls a family settled when none of its species is in doubt', () => {
  expect(facts[1]?.positions).toMatchObject([
    { value: 'solved_unspecified', original_word: '1 species accepted, none in doubt' },
  ]);
});

it('leaves out families without a species, and place holders without a name', () => {
  expect(records.map(({ title }) => title)).toEqual(['Exemplidae', 'Certidae']);
});

it('stops at a word for the state of a name that it does not know', () => {
  const doubts = [{ ...register.doubts[0], taxonomicStatus: 'MISAPPLIED' }];
  const body = JSON.stringify({ ...register, doubts });
  expect(() => readItem(adapter, { ...item, body })).toThrow('taxonomicStatus');
});

it('reads every page, and adds up the counts of all phyla', async () => {
  const get = async (address: string) => {
    const query = new URL(address).searchParams;
    const answer = (results: unknown[], endOfRecords = true) => ({
      status: 200,
      etag: null,
      body: JSON.stringify({ count: 0, endOfRecords, results }),
    });
    expect(query.get('habitat')).toBe('MARINE');
    if (query.get('facet')) {
      const counts = query.get('status') === 'ACCEPTED' ? 5 : 2;
      const facets = [{ counts: [1, 99].map((name) => ({ name: String(name), count: counts })) }];
      return { status: 200, etag: null, body: JSON.stringify({ facets }) };
    }
    const rank = query.get('rank');
    if (rank === 'PHYLUM') return answer([{ key: 70 }, { key: 71 }]);
    if (rank === 'FAMILY') {
      const isFirst = query.get('offset') === '0';
      return answer([isFirst ? register.families[0] : register.families[1]], !isFirst);
    }
    return answer(query.get('status') === 'DOUBTFUL' ? [register.doubts[0]] : [register.doubts[2]]);
  };
  const bodies: string[] = [];
  const context = { http: { get } } as unknown as FetchContext;
  for await (const { body } of adapter.fetch(context)) bodies.push(body);
  expect(JSON.parse(bodies[0] ?? '')).toMatchObject({
    families: [{ key: 1 }, { key: 2 }],
    species: { '1': 14 },
    doubts: [{ taxonomicStatus: 'ACCEPTED' }, { taxonomicStatus: 'DOUBTFUL' }],
  });
});

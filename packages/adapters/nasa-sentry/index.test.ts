import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { REMOVED } from './manifest.ts';

const read = (name: string, url: string) => ({
  name,
  url,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures', name), 'utf8'),
  context: {},
});
const atRisk = read('at-risk.json', 'https://ssd-api.jpl.nasa.gov/sentry.api');
const removed = read('removed.json', REMOVED);

// The list that an asteroid is on is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [atRisk, removed], unknownStatus: null });

const records = [atRisk, removed].flatMap((item) => readItem(adapter, item));
const factsOf = (id: string) => {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

it('says how likely an impact is, in odds', () => {
  expect(factsOf('2008 JL3')).toMatchObject({
    page: { key: 'asteroid-impact:2008-jl3', title: 'Could the asteroid 2008 JL3 hit Earth?' },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Chance that it hits Earth', value: '1 in 5,800' },
            { name: 'Possible year', value: '2027 to 2126' },
            { name: 'Size', value: 'about 30 meters' },
            { name: 'Last seen', value: '2008-05' },
          ],
        },
      },
    ],
    positions: [{ value: 'stated_open', asserted_at: null }],
  });
});

it('settles an asteroid that was removed, on the day it was', () => {
  expect(factsOf('2024 YR4')).toMatchObject({
    page: { title: 'Could the asteroid 2024 YR4 hit Earth?' },
    positions: [
      { value: 'solved_unspecified', original_word: 'Removed', asserted_at: '2026-03-05' },
    ],
  });
});

it('gives numbered asteroids the name that people know', () => {
  expect(factsOf('99942').page).toMatchObject({
    title: 'Could the asteroid Apophis hit Earth?',
    names: ['Apophis', '99942'],
  });
  expect(factsOf('29075').page?.title).toBe('Could the asteroid 1950 DA hit Earth?');
});

it('lists an asteroid once that was removed under a name and again under its number', () => {
  const ids = records.map((record) => record.native_id);
  expect(ids).toContain('620100');
  expect(ids).not.toContain('2016 WJ1');
});

it('refuses a list that is cut short', () => {
  const body = JSON.stringify({ ...JSON.parse(atRisk.body), count: '2282' });
  expect(() => adapter.parse({ ...atRisk, body })).toThrow('of 2282 asteroids');
});

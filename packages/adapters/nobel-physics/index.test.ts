import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'page-00000.json',
  url: 'https://api.nobelprize.org/2.1/nobelPrizes?nobelPrizeCategory=phy&limit=1000',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/prizes.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// A prize is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('asks what the prize answered, and quotes the prize', () => {
  expect(factsOf('1972-66')).toMatchObject({
    page: { key: 'nobel-physics:1972-66', title: 'Theory of superconductivity' },
    statements: [
      {
        body: 'Why do some metals lose all electrical resistance in the cold?',
        context_json: {
          facts: [
            { name: 'Prize year', value: '1972' },
            { name: 'Laureates', value: 'John Bardeen, Leon N. Cooper, Robert Schrieffer' },
          ],
        },
      },
    ],
    positions: [
      {
        value: 'awarded',
        original_word:
          'for their jointly developed theory of superconductivity, usually called the BCS-theory',
        source_url: 'https://www.nobelprize.org/prizes/physics/1972/summary/',
        asserted_at: '1972-10-20',
      },
    ],
  });
  expect(factsOf('1917-22').positions[0]?.original_word).toContain('Röntgen radiation');
});

it('keeps two works that share a year apart, and leaves out inventions', () => {
  const ids = records.map(({ native_id }) => native_id);
  expect(ids).toEqual(expect.arrayContaining(['1936-42', '1936-43']));
  // Lighthouse regulators, and elements that turned out to be something else.
  expect(ids.filter((id) => /^(?:1912|1938)-/.test(id))).toEqual([]);
});

it('takes a discovery from a later year without a list', () => {
  const later = (motivation: string) =>
    readItem(adapter, {
      ...item,
      body: JSON.stringify({
        nobelPrizes: [
          {
            awardYear: '2031',
            laureates: [
              { id: '9', knownName: { en: 'A. Person' }, motivation: { en: motivation } },
            ],
          },
        ],
      }),
    });
  const [record] = later('for the discovery of a new kind of matter');
  expect(record?.title).toBe('New kind of matter');
  expect(record && emitFacts(adapter, record).statements[0]?.body).toBeNull();
  expect(later('for the invention of a better microscope')).toEqual([]);
});

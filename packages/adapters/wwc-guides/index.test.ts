import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// The part of each page that holds the advice.
const folder = path.join(import.meta.dirname, 'fixtures');
const items = readdirSync(folder).map((file) => {
  const name = path.basename(file, '.txt');
  return {
    name,
    url: `https://ies.ed.gov/ncee/wwc/PracticeGuide/${name}`,
    body: readFileSync(path.join(folder, file), 'utf8'),
    context: {},
  };
});
const itemOf = (name: string) => {
  const item = items.find((each) => each.name === name);
  if (!item) throw new Error(`${name} is missing`);
  return item;
};
const factsOf = (name: string) =>
  readItem(adapter, itemOf(name)).map((record) => emitFacts(adapter, record));

const reading = itemOf('21');
describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: { ...reading, body: reading.body.replace('Strong Evidence', 'Some Evidence') },
});

it('makes a page for each piece of advice, with how strong the evidence is', () => {
  const facts = factsOf('21');
  expect(facts[1]).toMatchObject({
    page: {
      key: 'wwc-guide:21-2',
      title:
        'Develop awareness of the segments of sounds in speech and how they link to letters (learning to read, kindergarten to grade 3)',
      subfields: ['3304'],
    },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Evidence', value: 'Strong Evidence' },
            { name: 'Guide', value: expect.stringMatching(/^Foundational Skills/) },
            { name: 'Published', value: 'July 2016 (Revised December 2019)' },
          ],
        },
      },
    ],
    positions: [{ value: 'confirmed', original_word: 'Strong Evidence', asserted_at: '2019' }],
  });
  expect(facts.map(({ positions }) => positions[0]?.value)).toEqual([
    'stated_open',
    'confirmed',
    'confirmed',
    'candidate',
  ]);
});

it('reads advice in two parts, and leaves out the steps of one', () => {
  const ids = readItem(adapter, itemOf('1')).map(({ native_id }) => native_id);
  expect(ids).toEqual(['1-1', '1-2', '1-3', '1-4', '1-5a', '1-5b', '1-6a', '1-6b', '1-7']);
  expect(factsOf('29')[2]?.page?.title).toBe(
    'Routinely use a set of comprehension-building practices to help students make sense of the text (reading help, grades 4 to 9)',
  );
});

it('opens no page for a guide that a newer one replaced', () => {
  expect(factsOf('9')).toEqual([]);
});

it('reads the list, and then each guide once', async () => {
  const asked: string[] = [];
  const get = async (url: string) => {
    asked.push(url);
    const link = (id: number) => `<a href="/ncee/WWC/PracticeGuide/${id}">`;
    return { url, body: link(4) + link(4) + link(12), etag: null };
  };
  const context = { http: { get } } as unknown as Parameters<typeof adapter.fetch>[0];
  const names = [];
  for await (const { name } of adapter.fetch(context)) names.push(name);
  expect(names).toEqual(['4', '12']);
  expect(asked).toHaveLength(3);
});

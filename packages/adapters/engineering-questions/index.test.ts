import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'papers');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/engineering-questions/papers/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

// Being called open in the paper is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('shows the sentence that calls a question open, and names its paper', () => {
  const record = records.find(({ native_id }) => native_id === 'PMC7560297-1');
  if (!record) throw new Error('The question is missing');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: {
      key: 'engineering-question:PMC7560297-1',
      title: 'How much do old and new asphalt binders blend when a road is recycled?',
      subfields: ['2205'],
    },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Subject', value: 'Roads' },
            { name: 'In the paper’s words', value: expect.stringContaining('is still debated') },
            { name: 'Listed in', url: expect.stringMatching(/^https:\/\/doi\.org\/10\.3390\//) },
          ],
        },
      },
    ],
    positions: [{ value: 'stated_open', original_word: 'still debated' }],
    actors: [{ kind: 'team', name: 'Tarsi and others (2020)' }],
  });
});

it('asks nothing twice, and leaves no mark of a reference in a quote', () => {
  const titles = records.map(({ title }) => title);
  expect(new Set(titles).size).toBe(titles.length);
  // A title stands alone, so it cannot point at its paper.
  expect(titles.filter((title) => /\b(this|these)\b/i.test(title ?? ''))).toEqual([]);
  for (const { fields, native_id } of records) {
    expect(String(fields.quote), native_id).toMatch(/^[A-Z\d“(]|^translating /);
    expect(String(fields.quote), native_id).not.toMatch(/\[|\(\s*[,;)]|,\s*[,.;]/);
  }
});

it.each([
  ['power grids and storage', '2102', 20],
  ['renewable energy', '2105', 25],
  ['devices for the body', '2204', 15],
  ['structures and roads', '2205', 20],
  ['electronics', '2208', 30],
  ['manufacturing', '2209', 15],
  ['machines', '2210', 30],
  ['robots and control', '2207', 15],
  ['signals', '1711', 6],
  ['architecture', '2216', 4],
  ['chips and light', 'own:semiconductors', 3],
  ['buildings', '2215', 5],
])('has questions on %s', (_, code, least) => {
  const found = records.filter(({ fields }) => fields.subfield === code);
  expect(found.length).toBeGreaterThanOrEqual(least);
});

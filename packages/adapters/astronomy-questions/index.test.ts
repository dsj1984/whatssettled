import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'papers');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/astronomy-questions/papers/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

// Being on a list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

it('quotes a question and names the paper that lists it', () => {
  expect(factsOf('PMC12479627-5')).toMatchObject({
    page: {
      key: 'astronomy-question:PMC12479627-5',
      title: 'What sets where debris discs form?',
      subfields: ['own:exoplanets'],
    },
    positions: [
      { value: 'stated_open', original_word: 'questions that remain largely unanswered' },
    ],
    actors: [{ kind: 'team', name: 'Bannister and others (2025)' }],
  });
});

it('shows the sentence of the paper beside a question in our words', () => {
  expect(factsOf('arXiv-2612-15670-1')).toMatchObject({
    page: { title: 'How do disk galaxies without a central bulge form?' },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Subject' },
            { name: 'In the paper’s words', value: expect.stringContaining('remains unclear') },
            { name: 'Listed in', url: 'https://doi.org/10.48550/arXiv.2612.15670' },
          ],
        },
      },
    ],
    positions: [{ original_word: 'remains unclear' }],
  });
});

it.each([
  ['cosmology', 30],
  ['galaxies', 90],
  ['life-beyond-earth', 40],
  ['stars', 80],
])('has big questions on %s, not only catalogs', (part, least) => {
  const found = records.filter(({ fields }) => fields.subfield === `own:${part}`);
  expect(found.length).toBeGreaterThanOrEqual(least);
});

it('asks nothing twice, and nothing with an open bracket', () => {
  const titles = records.map(({ title }) => title ?? '');
  expect(titles.filter((title, at) => titles.indexOf(title) !== at)).toEqual([]);
  expect(titles.filter((title) => /\[[^\]]*$/.test(title))).toEqual([]);
});

it('takes no paper whose license forbids sharing', () => {
  for (const item of items) {
    const body = item.body.replace(/"CC-BY-/, '"CC-BY-NC-');
    expect(() => adapter.parse({ ...item, body })).toThrow('license');
  }
});

it('refuses a quote that does not hold its word, and a question nobody calls open', () => {
  const item = items.find(({ name }) => name === 'arXiv-2612-15670.json');
  if (!item) throw new Error('No paper');
  const misquoted = item.body.replace('"word": "remains unclear"', '"word": "is well known"');
  expect(() => adapter.parse({ ...item, body: misquoted })).toThrow('does not say');
  const { quotes: _, ...paper } = JSON.parse(item.body);
  expect(() => adapter.parse({ ...item, body: JSON.stringify(paper) })).toThrow('no word');
});

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'results');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/bird-lists/results/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// A bird that a list leaves out has no word, and any other word names a species.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('gives each of the four lists its own say where they do not agree', () => {
  const lists = ['ioc-world-bird-list', 'avilist', 'clements-checklist', 'birdlife-international'];
  const [first, ...others] = lists.map((list) => factsOf(`ocreatus-addae/${list}`));
  expect(first?.page).toMatchObject({
    title: 'Is the Rufous-booted Racket-tail a species of its own?',
    names: ['Rufous-booted Racket-tail', 'Ocreatus addae'],
  });
  for (const other of others) {
    expect(other.page).toEqual(first?.page);
    expect(other.statements).toEqual(first?.statements);
  }
  expect([first, ...others].map((facts) => facts?.positions[0])).toMatchObject([
    { value: 'confirmed', said_by: 'ioc-world-bird-list' },
    { value: 'confirmed', said_by: 'avilist' },
    { value: 'confirmed', said_by: 'clements-checklist' },
    {
      value: 'refuted',
      said_by: 'birdlife-international',
      original_word: 'Part of Ocreatus underwoodii',
    },
  ]);
});

it('says when a list leaves a bird out', () => {
  expect(factsOf('ocreatus-peruanus/birdlife-international').positions).toMatchObject([
    { value: 'refuted', original_word: 'Not listed as a species' },
  ]);
});

it('has one record for a bird that all lists agree on', () => {
  const ostrich = records.filter(({ native_id }) => native_id.startsWith('struthio-camelus/'));
  expect(ostrich).toHaveLength(1);
  expect(factsOf(ostrich[0]?.native_id ?? '').statements[0]?.context_json.facts).toContainEqual({
    name: 'Also a species in',
    value: 'AviList, Clements Checklist, BirdLife International',
  });
});

it('gives each bird a page of its own', () => {
  const pages = new Map(
    records.map(({ native_id, fields }) => [native_id.split('/')[0], fields.key]),
  );
  expect(new Set(pages.values()).size).toBe(pages.size);
});

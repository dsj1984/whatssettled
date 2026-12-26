import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'ratings.json',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'results/ratings.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (title: string) => {
  const record = records.find((each) => each.title === title);
  if (!record) throw new Error(`${title} is missing`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: {
    ...item,
    body: item.body.replace('"Does Not Currently Meet Criteria"', '"Another word"'),
  },
});

it('tells a program that helps from one that did not', () => {
  expect(factsOf("Does “'Ohana Conferencing” help children and their families?")).toMatchObject({
    page: { subfields: ['own:families'] },
    positions: [{ value: 'not_replicated', original_word: 'Does Not Currently Meet Criteria' }],
  });
  expect(
    factsOf('Does “Mindfulness-Based Cognitive Therapy” help children and their families?'),
  ).toMatchObject({
    positions: [{ value: 'confirmed' }],
  });
});

it('gives each its own title', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
});

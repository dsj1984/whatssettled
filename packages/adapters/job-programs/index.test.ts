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
  unknownStatus: { ...item, body: item.body.replace('"Mixed support"', '"Another word"') },
});

it('gives each outcome of a program its own rating', () => {
  expect(
    factsOf("Does “Connecticut's Jobs First Program” get people off benefits in the long term?"),
  ).toMatchObject({
    page: { subfields: ['own:jobs'] },
    positions: [{ value: 'not_replicated', original_word: 'Not supported' }],
  });
  expect(
    factsOf(
      'Does “Minnesota Subsidized and Transitional Employment Demonstration (MSTED)” help people have a job in the short term?',
    ),
  ).toMatchObject({
    positions: [{ value: 'candidate' }],
  });
});

it('gives each its own title', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
});

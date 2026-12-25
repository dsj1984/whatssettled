import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'results');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/research-methods/results/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// The verdict is one of four values, checked when the file is read.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('confirms what a review found with high certainty', () => {
  expect(factsOf('parker-2026-7.1')).toMatchObject({
    page: {
      key: 'research-method:parker-2026-7.1',
      subfields: ['own:research-on-research'],
    },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Subject', value: 'Joining a clinical trial' },
            {
              name: 'What the review says',
              value: expect.stringMatching(/increases recruitment$/),
            },
            { name: 'Average effect', value: 'Risk difference 6% (95% CI 3% to 9%)' },
            { name: 'Experiments compared', value: '2' },
            { name: 'People in them', value: '1,450' },
            { name: 'Certainty, as the review grades it', value: 'high' },
            { name: 'Review', url: 'https://doi.org/10.1002/14651858.MR000013.pub7' },
          ],
        },
      },
    ],
    positions: [
      { value: 'confirmed', original_word: 'increases recruitment', asserted_at: '2026-09-15' },
    ],
  });
});

it('tells no effect from an open question', () => {
  expect(factsOf('parker-2026-28.1').positions).toMatchObject([{ value: 'not_replicated' }]);
  expect(factsOf('parker-2026-30.1').positions).toMatchObject([
    { value: 'stated_open', original_word: 'very uncertain' },
  ]);
});

it('calls no effect mixed when the experiments differ considerably', () => {
  for (const { native_id, fields } of records.filter(({ url }) => url.includes('MR000008'))) {
    const { result, spread = 0, word } = Object(fields);
    if (word !== 'no evidence for an effect') expect(result, native_id).toBe('confirmed');
    else expect(result, native_id).toBe(spread >= 75 ? 'mixed' : 'not_replicated');
  }
});

it('takes the deciding words from the finding, and asks nothing twice', () => {
  for (const { native_id, fields } of records)
    expect(String(fields.finding), native_id).toContain(fields.word);
  const titles = records.map(({ title }) => title);
  expect(new Set(titles).size).toBe(titles.length);
});

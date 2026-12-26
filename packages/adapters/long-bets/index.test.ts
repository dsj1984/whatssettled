import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { QUESTIONS } from './names.ts';

const folder = path.join(import.meta.dirname, 'fixtures');
/** Only the lines about the bet. The words of the bet and the arguments are not ours to copy. */
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://longbets.org/${path.basename(name, '.html')}/`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// The winner has a badge, and there are no status words.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('says who won, and what that means for the question', () => {
  expect(factsOf('362')).toMatchObject({
    page: { key: 'long-bet:362', subfields: ['own:forecasting'] },
    statements: [
      {
        context_json: {
          facts: expect.arrayContaining([
            { name: 'The answer', value: 'Yes' },
            { name: 'Years of the bet', value: '2008 to 2017' },
          ]),
        },
      },
    ],
    positions: [{ value: 'solved_unspecified', original_word: 'Won by Warren Buffett' }],
  });
});

it('turns the answer round where the question is the other way round', () => {
  // The prediction was that no such Nobel Prize would come, and it was right.
  expect(factsOf('12').statements[0]?.context_json).toMatchObject({
    facts: expect.arrayContaining([
      { name: 'The answer', value: 'No' },
      { name: 'Won by', value: 'John Horgan' },
    ]),
  });
});

it('keeps a bet open until somebody has won, also one without an end', () => {
  expect(factsOf('1').positions[0]?.value).toBe('stated_open');
  expect(factsOf('7').statements[0]?.context_json).toMatchObject({
    facts: expect.arrayContaining([{ name: 'Years of the bet', value: '2002, with no end' }]),
  });
});

it('stops at a page without a bet', () => {
  const [item] = items;
  if (!item) throw new Error('No bets');
  expect(() => readItem(adapter, { ...item, body: '<p>Sign in</p>' })).toThrow('shows no bet');
  expect(records).toHaveLength(Object.keys(QUESTIONS).length);
});

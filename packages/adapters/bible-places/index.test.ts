import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// Lines of the real file, cut to the fields that are read.
const item = {
  name: 'ancient.jsonl',
  url: 'https://raw.githubusercontent.com/openbibleinfo/Bible-Geocoding-Data/main/data/ancient.jsonl',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/ancient.jsonl'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (start: string) => {
  const record = records.find((each) => each.title?.startsWith(start));
  if (!record) throw new Error(`${start} is missing`);
  return emitFacts(adapter, record);
};

// The verdict is a number, so there is no word it could fail to know.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('settles a place that most sources agree on', () => {
  expect(factsOf('Where was Abdon,')).toMatchObject({
    page: { key: 'bible-place:a72a1ff', title: 'Where was Abdon, named in Josh 21:30?' },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Best supported today', value: 'Tel Avdon (83%)' },
            { name: 'Named in', value: 'Josh 21:30, 1 Chr 6:74' },
          ],
        },
      },
    ],
    positions: [{ value: 'solved_unspecified', original_word: 'high confidence' }],
  });
});

it('leaves a place open that sources look for in several spots', () => {
  expect(factsOf('Where was Anathoth,')).toMatchObject({
    statements: [
      {
        context_json: {
          facts: [
            { value: 'Ras el Kharruba (42%)' },
            { name: 'Also proposed', value: expect.stringContaining('Anata (22%)') },
            { name: 'Named in' },
          ],
        },
      },
    ],
    positions: [{ value: 'stated_open' }],
  });
});

it('gives no page to a place everybody knows, or to a name that is no place', () => {
  for (const name of ['Achaia', 'Megiddo', 'the East Gate', 'Eden', 'Harim'])
    expect(records.map(({ title }) => title).join('\n')).not.toContain(`Where was ${name},`);
});

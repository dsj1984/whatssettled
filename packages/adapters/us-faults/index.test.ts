import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const name = 'usgs-2020.json';
const item = {
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/us-faults/lists/${name}`,
  body: readFileSync(path.join(import.meta.dirname, 'lists', name), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const facts = records.map((record) => emitFacts(adapter, record));
const named = (title: string) => {
  const at = records.findIndex((record) => record.title === title);
  return facts[at];
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('"class": "B"', '"class": "Z"') },
  complete: true,
});

it('repeats how good the evidence is', () => {
  expect(named('San Andreas fault zone')).toMatchObject({
    page: {
      title: 'Has the San Andreas fault zone (California) moved in the past 1.6 million years?',
    },
    statements: [
      {
        context_json: {
          facts: [
            { value: 'California' },
            { value: 'Right lateral' },
            { value: 'In the past 150 years' },
            { value: '1' },
          ],
        },
      },
    ],
    positions: [{ value: 'confirmed', original_word: 'Class A' }],
  });
  expect(named('Kittitas Valley faults')).toMatchObject({
    page: { title: expect.stringMatching(/^Have the Kittitas Valley faults/) },
    positions: [{ value: 'stated_open', original_word: 'Class B' }],
  });
});

it('gives every fault a title of its own', () => {
  const titles = facts.map(({ page }) => page?.title);
  expect(new Set(titles).size).toBe(titles.length);
  expect(named('Faults near Garcia')?.page?.title).toMatch(/^Have the faults near Garcia/);
  expect(named('Kilauea Volcano')?.page?.title).toMatch(/^Has Kilauea Volcano/);
});

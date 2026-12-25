import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { asksWhatToTake, placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'findings.json',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'results/findings.json'), 'utf8'),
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
  unknownStatus: { ...item, body: item.body.replace('Insufficient Evidence', 'Withdrawn') },
});

it('says what the task force found, and when', () => {
  expect(
    factsOf('Oral Health: Dental Caries (Cavities): Community Water Fluoridation'),
  ).toMatchObject({
    page: { subfields: ['3500'] },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Subject', value: 'Oral Health' },
            { name: 'Finding', value: 'Recommended (strong)' },
            { name: 'Decided', value: 'April 2013' },
          ],
        },
      },
    ],
    positions: [{ value: 'confirmed', original_word: 'Recommended (strong)', asserted_at: '2013' }],
  });
  expect(factsOf('Preventing Skin Cancer: Mass Media').positions).toMatchObject([
    { value: 'stated_open' },
  ]);
  expect(
    factsOf('Excessive Alcohol Use: Privatization of Retail Alcohol Sales').positions,
  ).toMatchObject([{ value: 'not_replicated' }]);
});

it('has a subject for each, no name twice, and nothing about what to take', () => {
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
  for (const { title, fields } of records) {
    expect(placeOfCode(String(fields.subfield)), title ?? '').toBeTruthy();
    expect(asksWhatToTake(title ?? ''), title ?? '').toBe(false);
  }
});

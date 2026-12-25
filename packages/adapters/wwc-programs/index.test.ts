import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'programs.json',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'results/programs.json'), 'utf8'),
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
  unknownStatus: { ...item, body: item.body.replace('Mixed Effects', 'Some Effects') },
});

it('says what a program does for one outcome', () => {
  expect(factsOf('Effect of Dual Enrollment Programs on finishing college')).toMatchObject({
    page: { subfields: ['3304'] },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Rating', value: 'Positive Effects' },
            { name: 'Subject', value: 'Transition to College' },
            { name: 'Studies that count' },
            { name: 'People in them' },
          ],
        },
      },
    ],
    positions: [{ value: 'confirmed', original_word: 'Positive Effects' }],
  });
});

it('gives each its own title and key', () => {
  for (const values of [records.map(({ title }) => title), records.map((r) => r.native_id)])
    expect(new Set(values).size).toBe(records.length);
});

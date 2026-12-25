import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const read = (file: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', file), 'utf8');
const item = {
  name: 'chart.ttl',
  url: 'https://example.org/chart.ttl',
  body: read('chart.ttl'),
  context: { points: read('gssps.html') },
};
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: {
    ...item,
    context: { points: item.context.points.replace('Ratified 2018', 'Postponed') },
  },
});

it('takes ages, and periods where there are no ages', () => {
  const ids = records.map(({ native_id }) => native_id);
  expect(ids).toContain('Aptian');
  expect(ids).toContain('Tonian');
  for (const id of ['Cretaceous', 'Miocene', 'Hadean']) expect(ids).not.toContain(id);
});

it('says when a boundary was ratified, and where it is marked', () => {
  expect(factsOf('Meghalayan')).toMatchObject({
    page: { title: 'Is the start of the Meghalayan age officially defined?' },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Starts', value: '4,200 years ago' },
            { name: 'Marked at', value: 'Mawmluh Cave, Meghalaya, India' },
          ],
        },
      },
    ],
    positions: [
      { value: 'solved_unspecified', original_word: 'Ratified 2018', asserted_at: '2018' },
    ],
  });
});

it.each([
  ['Aptian', 'stated_open', 'No ratified boundary point'],
  ['Anisian', 'stated_open', 'Proposed'],
  // On the chart, and not in the table of points.
  ['Wuliuan', 'solved_unspecified', 'Ratified'],
  // Set as a number of years, which only the table says.
  ['Tonian', 'solved_unspecified', 'Ratified 1990'],
])('reads %s as %s', (id, value, original_word) => {
  expect(factsOf(id).positions).toMatchObject([{ value, original_word }]);
});

it('names an age that has only a number', () => {
  expect(factsOf('CambrianStage10').page?.title).toBe(
    'Is the start of Cambrian Stage 10 officially defined?',
  );
});

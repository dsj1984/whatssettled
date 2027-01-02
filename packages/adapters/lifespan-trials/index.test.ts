import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// The table of the page, as it was on 2027-01-02.
const item = {
  name: 'itp.html',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/itp.txt'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};
const linesOf = (id: string) =>
  (factsOf(id).statements[0]?.context_json.facts ?? []) as { name: string; value: string }[];
const answerOf = (id: string) => linesOf(id).find(({ name }) => name === 'The answer')?.value;

// A test has p-values or none, so there is no word that could be new.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('joins the tests of a compound, and keeps small p-values', () => {
  const { page, positions } = factsOf('rapamycin');
  expect(page?.title).toBe('Does rapamycin change how long mice live?');
  expect(positions).toMatchObject([{ value: 'confirmed' }]);
  expect(linesOf('rapamycin')).toHaveLength(5);
  expect(linesOf('rapamycin')[1]?.value).toBe(
    '14 ppm in the food, from the age of 20 months. Difference in females p < 0.0001; males p < 0.0001',
  );
  expect(answerOf('17-a-estradiol')).toContain('in males only');
});

it('does not call a compound useless when no difference was found', () => {
  expect(factsOf('resveratrol').positions).toMatchObject([{ value: 'inconclusive' }]);
  expect(answerOf('resveratrol')).toContain('could have been missed');
});

it('stops when the table has other columns', () => {
  const body = item.body.replace('Dose in food', 'Dose by weight');
  expect(() => adapter.parse({ ...item, body })).toThrow('other columns');
});

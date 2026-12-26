import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'results');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/rebuilt-models/results/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// The verdict is one of a few values, checked when the file is read.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('says whether the first results came out again, and links the paper', () => {
  expect(factsOf('10371655-result')).toMatchObject({
    page: { key: 'rebuilt-model:10371655-result', subfields: ['own:computational-science'] },
    statements: [
      { context_json: { facts: expect.arrayContaining([{ name: 'Subject', value: 'Nature' }]) } },
    ],
    positions: [{ value: 'confirmed', source_url: 'https://doi.org/10.5281/zenodo.10371655' }],
  });
  expect(factsOf('6574639-result').positions[0]?.value).toBe('not_replicated');
});

it('takes the deciding words from the paper, and asks nothing twice', () => {
  for (const { native_id, fields } of records)
    expect(String(fields.finding), native_id).toContain(fields.word);
  const titles = records.map(({ title }) => title);
  expect(new Set(titles).size).toBe(titles.length);
});

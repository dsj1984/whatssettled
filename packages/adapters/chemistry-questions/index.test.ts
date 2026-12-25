import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { placeOfCode } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'papers');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/chemistry-questions/papers/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// Being in the paper is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('quotes a question and names the paper that asks it', () => {
  expect(factsOf('PMC9814471-1')).toMatchObject({
    page: {
      key: 'chemistry-question:PMC9814471-1',
      title: 'Why are some compounds polymorphic [able to form several crystals] and others not?',
      subfields: ['1606'],
    },
    positions: [{ value: 'stated_open', original_word: 'open questions' }],
    actors: [{ kind: 'team', name: 'Cruz-Cabeza and others (2020)' }],
  });
});

it('shows the sentence of the paper beside a question in our words', () => {
  expect(factsOf('PMC9814366-1')).toMatchObject({
    page: { title: 'How do Grignard reagents form?', subfields: ['1605'] },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Subject' },
            {
              name: 'In the paper’s words',
              value: expect.stringContaining('after more than 100 years, is still unknown'),
            },
            { name: 'Listed in', url: 'https://doi.org/10.1038/s42004-020-00408-8' },
          ],
        },
      },
    ],
    positions: [{ original_word: 'is still unknown' }],
  });
});

it('asks nothing twice, and nothing with an open bracket', () => {
  const titles = records.map(({ title }) => title ?? '');
  expect(titles.filter((title, at) => titles.indexOf(title) !== at)).toEqual([]);
  expect(titles.filter((title) => /\[[^\]]*$/.test(title))).toEqual([]);
});

it('has enough on chemical engineering for a field of its own', () => {
  const inField = records.filter(
    ({ fields }) => placeOfCode(String(fields.subfield))?.field === '15',
  );
  expect(inField.length).toBeGreaterThanOrEqual(50);
});

it.each([
  ['biomaterials', '2502', 5],
  ['ceramics and composites', '2503', 15],
  ['electronic, optical and magnetic materials', '2504', 20],
  ['metals and alloys', '2506', 30],
  ['polymers', '2507', 10],
])('has questions on %s', (_, code, least) => {
  const found = records.filter(({ fields }) => fields.subfield === code);
  expect(found.length).toBeGreaterThanOrEqual(least);
});

it('takes no paper whose license forbids sharing, and no quote without its word', () => {
  const item = items.find(({ name }) => name === 'PMC9814366.json');
  if (!item) throw new Error('No paper');
  const nonCommercial = item.body.replace('"CC-BY-', '"CC-BY-NC-');
  expect(() => adapter.parse({ ...item, body: nonCommercial })).toThrow('license');
  const misquoted = item.body.replace('"is still unknown"', '"is well known"');
  expect(() => adapter.parse({ ...item, body: misquoted })).toThrow('does not say');
});

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'papers');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/humanities-questions/papers/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

// Being on a list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

it('keeps a question that the paper asks', () => {
  const page = factsOf('PMC7437648-1');
  expect(page).toMatchObject({
    page: {
      key: 'humanities-question:PMC7437648-1',
      title: 'How should we understand zero as a mathematical entity?',
      subfields: ['1211'],
    },
    positions: [{ value: 'stated_open', original_word: 'open questions' }],
  });
});

it('shows the sentence of the paper beside a question in our words', () => {
  expect(factsOf('PMC10199439-1')).toMatchObject({
    page: { subfields: ['1402'] },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Subject', value: 'Accounting' },
            { name: 'In the paper’s words', value: expect.stringContaining('open question') },
            { name: 'Listed in', url: 'https://doi.org/10.1007/s11573-023-01158-4' },
          ],
        },
      },
    ],
    positions: [{ original_word: 'still an open question' }],
  });
});

it.each([
  ['1208', 'literature'],
  ['1210', 'music'],
  ['1212', 'religion'],
  ['1213', 'art'],
  ['1402', 'accounting'],
  ['3303', 'development'],
  ['3305', 'geography'],
  ['own:museums', 'museums'],
  ['own:periods', 'periods and dates'],
])('has questions of subfield %s, %s', (code) => {
  expect(records.filter(({ fields }) => fields.subfield === code).length).toBeGreaterThan(4);
});

it('asks nothing twice, and nothing with an open bracket', () => {
  const titles = records.map(({ title }) => title ?? '');
  expect(titles.filter((title, at) => titles.indexOf(title) !== at)).toEqual([]);
  expect(titles.filter((title) => /\[[^\]]*$/.test(title))).toEqual([]);
});

it('takes no paper whose license forbids sharing', () => {
  for (const item of items) {
    const body = item.body.replace(/"CC-BY-/, '"CC-BY-NC-');
    expect(() => adapter.parse({ ...item, body })).toThrow('license');
  }
});

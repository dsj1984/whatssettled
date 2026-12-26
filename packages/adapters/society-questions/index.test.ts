import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'papers');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/society-questions/papers/${name}`,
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

it('shows the sentence of the paper beside a question in our words', () => {
  expect(factsOf('PMC5990827-1')).toMatchObject({
    page: {
      key: 'society-question:PMC5990827-1',
      title: 'Where does a city end?',
      subfields: ['3322'],
    },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Subject', value: 'How cities grow' },
            { name: 'In the paper’s words', value: expect.stringContaining('open problem') },
            { name: 'Listed in', url: 'https://doi.org/10.1098/rsos.180468' },
          ],
        },
      },
    ],
    positions: [{ value: 'stated_open' }],
  });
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

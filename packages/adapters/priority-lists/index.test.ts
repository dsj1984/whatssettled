import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'papers');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/priority-lists/papers/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

// Being on a list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('quotes the question and names the paper that lists it', () => {
  const record = records.find(({ native_id }) => native_id === 'PMC12434440-7');
  if (!record) throw new Error('The question is missing');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: {
      key: 'priority:PMC12434440-7',
      title: 'How does an infection lead to sepsis?',
      subfields: ['2706'],
    },
    statements: [
      {
        body: null,
        context_json: {
          facts: [
            { name: 'Subject', value: 'Sepsis' },
            { name: 'Listed in', url: 'https://doi.org/10.1111/anae.16634' },
          ],
        },
      },
    ],
    positions: [{ value: 'stated_open', original_word: 'research priorities' }],
    actors: [{ kind: 'team' }],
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

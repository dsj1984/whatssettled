import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'reports');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/doe-key-questions/reports/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

// Being on the list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('quotes the question and names the report', () => {
  const record = records.find(({ native_id }) => native_id === 'plastics-2');
  if (!record) throw new Error('The question is missing');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: {
      key: 'doe-question:plastics-2',
      title: 'How can we directly transform mixed discarded plastics to desirable products?',
      subfields: ['2507'],
    },
    statements: [
      {
        body: null,
        context_json: {
          facts: [
            { name: 'Subject', value: 'Recycling plastics' },
            { name: 'Listed in', value: 'Chemical Upcycling of Polymers (2019)' },
          ],
        },
      },
    ],
    positions: [{ value: 'stated_open', original_word: 'Key question' }],
  });
});

it('files a question with another subject than the rest of its report', () => {
  const factsOf = (id: string) => {
    const record = records.find(({ native_id }) => native_id === id);
    return record && emitFacts(adapter, record);
  };
  expect(factsOf('magnetic-fusion-1')).toMatchObject({
    page: { subfields: ['own:plasma'] },
    positions: [{ original_word: 'Question' }],
  });
  expect(factsOf('magnetic-fusion-30')?.page?.subfields).toEqual(['2104']);
});

it('asks nothing twice, and nothing with an open bracket', () => {
  const titles = records.map(({ title }) => title ?? '');
  expect(titles.filter((title, at) => titles.indexOf(title) !== at)).toEqual([]);
  expect(titles.filter((title) => /\[[^\]]*$/.test(title))).toEqual([]);
});

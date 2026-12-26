import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { asksWhatToTake } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'papers');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/medicine-questions/papers/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

// Being on a list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('quotes the question and names the paper that lists it', () => {
  const record = records.find(({ native_id }) => native_id === 'PMC11683752-3');
  if (!record) throw new Error('The question is missing');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: {
      key: 'medicine-question:PMC11683752-3',
      title: 'What are the causes of endometriosis?',
    },
    positions: [{ value: 'stated_open' }],
    actors: [{ kind: 'team' }],
  });
});

it('asks nothing twice, and nothing with an open bracket', () => {
  const titles = records.map(({ title }) => title ?? '');
  expect(titles.filter((title, at) => titles.indexOf(title) !== at)).toEqual([]);
  expect(titles.filter((title) => /\[[^\]]*$/.test(title))).toEqual([]);
});

it('asks no reader what to take, or how much', () => {
  for (const { title } of records) {
    expect(asksWhatToTake(title ?? ''), title ?? '').toBe(false);
  }
});

it('takes no paper whose license forbids sharing', () => {
  for (const item of items) {
    const body = item.body.replace(/"CC-BY-/, '"CC-BY-NC-');
    expect(() => adapter.parse({ ...item, body })).toThrow('license');
  }
});

it('refuses a sentence that is no question', () => {
  const [item] = items;
  if (!item) throw new Error('No paper');
  const paper: unknown = JSON.parse(item.body);
  const body = JSON.stringify({ ...Object(paper), questions: { 1: 'Study a cell' } });
  expect(() => adapter.parse({ ...item, body })).toThrow();
});

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'papers');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/computing-papers/papers/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

// Being on a list is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error('The question is missing');
  return emitFacts(adapter, record);
};

it('quotes the question and names the report that lists it', () => {
  expect(factsOf('DagRep-12-10-61-2')).toMatchObject({
    page: {
      key: 'computing-question:DagRep-12-10-61-2',
      title: 'How fast does the average developer read code?',
      subfields: ['own:software-engineering'],
    },
    positions: [{ value: 'stated_open', tier: 'computational' }],
    actors: [{ kind: 'team' }],
  });
});

it('shows the sentence of a paper that only states that something is open', () => {
  const facts = factsOf('PMC8763035-a');
  expect(facts).toMatchObject({
    page: { subfields: ['msc:76'] },
    // The classes of mathematics are formal.
    positions: [{ original_word: 'remains an open question', tier: 'formal' }],
  });
  expect(JSON.stringify(facts.statements)).toContain(
    'stationary measure for the three-dimensional',
  );
});

it('refuses a word that the sentence does not use', () => {
  const item = items.find(({ name }) => name === 'PMC8763035.json');
  if (!item) throw new Error('No paper');
  const body = item.body.replace('"remains an open question"', '"is unsolved"');
  expect(() => adapter.parse({ ...item, body })).toThrow('does not say');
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

it('refuses a sentence that is no question', () => {
  const [item] = items;
  if (!item) throw new Error('No paper');
  const paper: unknown = JSON.parse(item.body);
  const body = JSON.stringify({ ...Object(paper), questions: { 1: 'Study a cell' } });
  expect(() => adapter.parse({ ...item, body })).toThrow();
});

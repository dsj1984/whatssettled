import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'questions.yaml',
  url: 'https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/open-problem-garden/questions/questions.yaml',
  body: readFileSync(path.join(import.meta.dirname, 'questions', 'questions.yaml'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// The entries are ours, and a status that is not on the list stops the reading.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('calls a question settled by the word of the paper that decides it', () => {
  expect(factsOf('cycle_double_cover_conjecture')).toMatchObject({
    page: { key: 'garden:cycle_double_cover_conjecture', subfields: ['msc:05'] },
    statements: [{ context_json: { our_words: true } }],
    positions: [{ value: 'proved', said_by: 'authors-of-2607-15399', asserted_at: '2026-07-16' }],
  });
});

it('keeps a claimed answer apart from a settled one', () => {
  const facts = factsOf('bouchets_6_flow_conjecture');
  expect(facts.positions).toMatchObject([{ value: 'stated_open', said_by: null }]);
  expect(facts.claims).toMatchObject([
    { about: [{ page: 'garden:bouchets_6_flow_conjecture', effect: 'proves' }] },
  ]);
  expect(facts.actors).toHaveLength(4);
});

it('leaves a claim to the source that lists it already', () => {
  const without = records.filter(({ fields }) => fields.status === 'claimed' && !fields.claim);
  expect(without.map(({ native_id }) => native_id)).toEqual([
    'rysers_conjecture',
    'fractional_hadwiger',
  ]);
});

it('makes no claim for a question that is open or settled', () => {
  for (const { native_id, fields } of records)
    if (fields.status !== 'claimed') expect(fields.claim, native_id).toBeUndefined();
});

it('asks nothing twice', () => {
  for (const values of [records.map((r) => r.title), records.map((r) => r.native_id)])
    expect(new Set(values).size).toBe(records.length);
});

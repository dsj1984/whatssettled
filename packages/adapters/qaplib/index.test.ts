import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'layouts.json',
  url: 'packages/adapters/qaplib/tables/layouts.json',
  body: readFileSync(path.join(import.meta.dirname, 'tables/layouts.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// Whether the best cost is proved was read when the table was copied.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('says what each family is about', () => {
  expect(factsOf('bur26a').page?.title).toBe(
    'What is the fastest typewriter keyboard with 26 keys in “Bur26a”?',
  );
  expect(factsOf('els19').page?.title).toBe(
    'What is the best place for each of 19 rooms of a hospital in “Els19”?',
  );
});

it('gives the lowest cost once it is proved', () => {
  expect(factsOf('nug30')).toMatchObject({
    page: { key: 'layout:nug30' },
    statements: [
      { context_json: { facts: [{ value: 'A cost of 6,124. Nothing is cheaper' }, {}] } },
    ],
    positions: [{ value: 'solved_unspecified', original_word: 'OPT' }],
  });
});

it('gives both bounds of an open problem, and says that the list is old', () => {
  const open = records.filter(({ fields }) => !fields.proved);
  expect(open).toHaveLength(32);
  for (const record of open) {
    expect(emitFacts(adapter, record).positions[0]?.value).toBe('stated_open');
    expect(Number(record.fields.bound)).toBeLessThan(Number(record.fields.best));
  }
});

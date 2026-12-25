import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { PROBLEMS } from './names.ts';

const item = {
  name: 'PROBLEMS.md',
  url: 'https://example.org/PROBLEMS.md',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/PROBLEMS.txt'), 'utf8'),
  context: {},
};
const idsIn = (body: string) => readItem(adapter, { ...item, body }).map((each) => each.native_id);

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('`OPEN`', '`LOST`') },
});

it('finds every problem that has a name here', () => {
  expect(idsIn(item.body).sort()).toEqual(Object.keys(PROBLEMS).sort());
});

it('asks our question and links to what is known', () => {
  const record = readItem(adapter, item).find(({ native_id }) => native_id === '072');
  if (!record) throw new Error('Junius is missing');
  expect(emitFacts(adapter, record)).toMatchObject({
    page: { key: 'historical-problem:072', subfields: ['own:authorship'] },
    statements: [{ context_json: { facts: [{ name: 'From', value: expect.any(String) }] } }],
    positions: [{ value: 'stated_open', original_word: 'OPEN' }],
  });
  expect(record.url).toMatch(/\/problems\/072-letters-of-junius/);
});

it('drops a problem that the catalog calls solved, because nobody else checked its answer', () => {
  const body = item.body.replace(/(\| `072` \|.*)`OPEN`/, '$1`SOLVED (Proven)`');
  expect(idsIn(body)).not.toContain('072');
});

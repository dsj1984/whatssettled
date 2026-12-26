import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const read = (name: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', name), 'utf8');

const items = [
  { name: 'jobshop/solutions/bks.json', file: 'job-shop.json' },
  { name: 'flexible-jobshop/solutions/bks.json', file: 'flexible-job-shop.json' },
].map(({ name, file }) => ({
  name,
  url: `https://github.com/ScheduleOpt/benchmarks/blob/main/${name}`,
  body: read(file),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

const [first] = items;
if (!first) throw new Error('No fixture');
describeAdapterContract(adapter, {
  fixtures: items,
  unknownStatus: { ...first, body: first.body.replaceAll('"closed"', '"maybe"') },
});

it('gives the shortest schedule of a closed problem, and when it was settled', () => {
  expect(factsOf('ft10')).toMatchObject({
    page: {
      key: 'job-shop:ft10',
      title: 'What is the shortest schedule for 10 jobs on 10 machines in “ft10”?',
    },
    statements: [
      { context_json: { facts: [{ value: '930 units of time. No schedule is shorter' }, {}, {}] } },
    ],
    positions: [{ value: 'solved_unspecified', original_word: 'closed' }],
  });
});

it('gives both bounds of an open problem, and no date', () => {
  const open = records.filter(({ fields }) => fields.status === 'open');
  expect(open.length).toBeGreaterThan(5);
  for (const record of open) {
    const [position] = emitFacts(adapter, record).positions;
    expect(position).toMatchObject({ value: 'open', asserted_at: null });
    expect(Number(record.fields.bound)).toBeLessThan(Number(record.fields.shortest));
  }
});

it('tells the two kinds of workshop apart', () => {
  const flexible = records.filter(({ fields }) => fields.is_flexible);
  expect(flexible.length).toBeGreaterThan(5);
  for (const { native_id } of flexible) expect(native_id).toMatch(/^flexible\//);
});

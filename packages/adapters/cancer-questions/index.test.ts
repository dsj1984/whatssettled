import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'questions.json',
  url: 'https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/cancer-questions/questions/questions.json',
  body: readFileSync(path.join(import.meta.dirname, 'questions', 'questions.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

// Every question has the same status.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('lists a question as open, in the words of the institute', () => {
  const record = records.find(({ native_id }) => native_id === '2017-6');
  expect(record && emitFacts(adapter, record)).toMatchObject({
    page: {
      key: 'cancer-question:2017-6',
      title:
        'How do circadian processes affect tumor development, progression, and response to therapy?',
    },
    statements: [{ context_json: { facts: [{ value: 'National Cancer Institute, 2017' }] } }],
    positions: [{ value: 'stated_open', tier: 'empirical' }],
  });
});

it('asks nothing twice', () => {
  for (const values of [records.map((r) => r.title), records.map((r) => r.native_id)])
    expect(new Set(values).size).toBe(records.length);
});

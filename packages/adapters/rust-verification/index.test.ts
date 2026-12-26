import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'print.html',
  url: 'https://model-checking.github.io/verify-rust-std/print.html',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/print.html'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('Resolved', 'Maybe') },
});

it('names who proved a part of the library', () => {
  expect(factsOf('5')).toMatchObject({
    page: { key: 'rust-verification:5', title: 'Is Rust’s linked list proved safe?' },
    statements: [
      {
        context_json: {
          facts: [{}, { value: '2024-07-01' }, { value: '$20,000' }, { value: 'Bart Jacobs' }],
        },
      },
    ],
    positions: [{ value: 'proved', original_word: 'Resolved' }],
  });
});

it('keeps a challenge without a proof open', () => {
  expect(factsOf('29').positions[0]?.value).toBe('open');
});

it('makes a question for a challenge that is new', () => {
  const body = item.body.replaceAll('challenge-31-', 'challenge-99-');
  const [record] = readItem(adapter, { ...item, body }).filter((r) => r.native_id === '99');
  if (!record) throw new Error('The challenge is missing');
  expect(emitFacts(adapter, record).page?.title).toBe(
    'Can this be proved of Rust’s standard library: “Verify the safety of BinaryHeap functions”?',
  );
});

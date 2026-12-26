import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { topicOf } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const dir = path.join(import.meta.dirname, 'collections');
const items = readdirSync(dir).map((name) => ({
  name,
  url: `packages/adapters/termination-competition/collections/${name}`,
  body: readFileSync(path.join(dir, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// The systems are counted, so there is no status word.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('is settled only when a second program checked every proof', () => {
  expect(factsOf('TRS_Standard/SK90')).toMatchObject({
    page: { title: 'Do the “SK90” term rewriting systems always stop?' },
    positions: [
      { value: 'solved_unspecified', original_word: '121 of 121 answered with a checked proof' },
    ],
  });
  expect(factsOf('TRS_Standard/Payet_23').positions).toMatchObject([
    { value: 'partly_settled', original_word: '0 of 10 answered with a checked proof' },
  ]);
});

it('lists the systems by answer and links each', () => {
  const topic = topicOf(factsOf('TRS_Standard/Hydras').statements[0]?.context_json ?? {});
  expect(topic?.lists.map(({ name }) => name)).toEqual([
    'Always stop, with a checked proof: 1',
    'Can run forever, with a checked proof: 1',
    'Can run forever, according to a program whose proof was not checked: 6',
    'No answer within a minute: 9',
  ]);
  expect(topic?.base).toMatch(/TRS_Standard\/Hydras\/$/);
  expect(topic?.lists[0]?.entries[0]?.at).toMatch(/\.ari$/);
});

it('gives each collection a title of its own', () => {
  const titles = records.map((record) => emitFacts(adapter, record).page?.title);
  expect(new Set(titles).size).toBe(records.length);
});

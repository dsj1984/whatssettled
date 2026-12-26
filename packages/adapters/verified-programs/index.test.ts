import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const folder = path.join(import.meta.dirname, 'programs');
const items = readdirSync(folder).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/verified-programs/programs/${name}`,
  body: readFileSync(path.join(folder, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));

function factsOf(id: string) {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

// The files have one of two states, checked when they are read.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('links the proof of a well-known method', () => {
  expect(factsOf('dijkstra-shortest-path')).toMatchObject({
    page: {
      key: 'verified-program:dijkstra-shortest-path',
      title: 'Is there a checked proof for Dijkstra’s method for shortest paths?',
    },
    positions: [
      {
        value: 'proved',
        asserted_at: '2012-01-30',
        source_url: 'https://www.isa-afp.org/entries/Dijkstra_Shortest_Path.html',
      },
    ],
  });
});

it('keeps what the proofs of a kernel do not cover open', () => {
  expect(factsOf('sel4-arm-code').positions[0]?.value).toBe('proved');
  expect(factsOf('sel4-boot').positions[0]).toMatchObject({
    value: 'open',
    original_word: 'Unverified',
  });
  // Nobody has checked a proof that does not exist.
  expect(factsOf('sel4-boot').statements[0]?.context_json).toMatchObject({
    facts: [{ name: 'About', value: 'The seL4 operating system' }],
  });
});

it('asks nothing twice', () => {
  const titles = records.map(({ title }) => title);
  expect(new Set(titles).size).toBe(titles.length);
});

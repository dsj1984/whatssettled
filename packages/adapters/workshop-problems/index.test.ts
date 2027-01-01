import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const dir = path.join(import.meta.dirname, 'lists');
const items = readdirSync(dir).map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/workshop-problems/lists/${name}`,
  body: readFileSync(path.join(dir, name), 'utf8'),
  context: {},
}));
const records = items.flatMap((item) => readItem(adapter, item));
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

// The entries are ours, and a status that is not on the list stops the reading.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('quotes a problem where the license allows it, and says so', () => {
  expect(factsOf('aim-tropschemes-1.15').statements).toMatchObject([
    {
      body: expect.stringContaining('splits as a sum of line bundles'),
      license_spdx: 'CC-BY-SA-3.0',
    },
  ]);
});

it('uses our words for the lists that it may not quote', () => {
  for (const { native_id, fields } of records)
    if (native_id.startsWith('colt-')) expect(fields.quote, native_id).toBeUndefined();
  expect(factsOf('colt-23-rudin12')).toMatchObject({
    statements: [{ context_json: { our_words: true }, license_spdx: null }],
    positions: [{ value: 'stated_open' }],
    claims: [{ about: [{ page: 'workshop:colt-23-rudin12', effect: 'disproves' }] }],
  });
});

it('calls a question settled by the word of the paper that decides it', () => {
  expect(factsOf('2310.18163-7.3')).toMatchObject({
    positions: [
      { value: 'proved', said_by: 'authors-of-10-1112-blms-70305', asserted_at: '2026-02-25' },
    ],
  });
});

it('calls a question settled by the note of the list', () => {
  expect(factsOf('aim-polypartition-2.4').positions).toMatchObject([
    {
      value: 'proved',
      said_by: null,
      source_url: 'https://web.archive.org/web/http://aimpl.org/polypartition/',
    },
  ]);
});

it('asks nothing twice', () => {
  for (const values of [records.map((r) => r.title), records.map((r) => r.native_id)])
    expect(new Set(values).size).toBe(records.length);
});

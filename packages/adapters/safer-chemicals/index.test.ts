import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { topicOf } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const name = 'safer-chemicals.json';
const item = {
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/safer-chemicals/lists/${name}`,
  body: readFileSync(path.join(import.meta.dirname, 'lists', name), 'utf8'),
  context: {},
};
const pages = readItem(adapter, item).map((record) => emitFacts(adapter, record));
const topics = pages.map(({ statements }) => topicOf(statements[0]?.context_json ?? {}));

// Every ingredient on the list has been judged, so there is no status word.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('lists each ingredient under its use, by how it was judged', () => {
  const lists = topics.flatMap((topic) => topic?.lists ?? []);
  const verified = lists.filter(({ name }) => name.startsWith('Verified'));
  expect(lists.flatMap(({ entries }) => entries)).toHaveLength(1058);
  expect(verified.flatMap(({ entries }) => entries)).toHaveLength(790);
  for (const { entries } of lists)
    for (const { text } of entries) expect(text).toMatch(/^CAS number \d+-\d\d-\d/);
  expect(topics[0]?.note).toContain('does not mean that a chemical is safe');
  expect(pages[0]).toMatchObject({
    page: { key: 'safer-chemical:solvents', subfields: ['1504'] },
    positions: [{ value: 'solved_unspecified' }],
  });
});

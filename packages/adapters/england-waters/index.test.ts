import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { topicOf } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const name = 'england-waters.json';
const item = {
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/england-waters/lists/${name}`,
  body: readFileSync(path.join(import.meta.dirname, 'lists', name), 'utf8'),
  context: {},
};
const pages = readItem(adapter, item).map((record) => emitFacts(adapter, record));
const topics = pages.map(({ statements }) => topicOf(statements[0]?.context_json ?? {}));

// A water without a grade is not in the file, so there is no status word.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('lists each water once, under its grade', () => {
  const entries = topics.flatMap((topic) => topic?.lists.flatMap((list) => list.entries) ?? []);
  expect(entries).toHaveLength(4919);
  expect(new Set(entries.map(({ at }) => at)).size).toBe(4919);
});

it('calls no river good, and keeps groundwater apart', () => {
  const page = (key: string) => pages.findIndex((facts) => facts.page?.key === key);
  expect(pages[page('england-water:tyne')]).toMatchObject({
    page: { title: 'How healthy are the rivers and lakes of the Tyne catchment?' },
    positions: [{ original_word: 'none of 122 in good condition overall, 42 with good ecology' }],
  });
  expect(topics[page('england-water:thames-gw')]?.lists.map(({ name: list }) => list)).toEqual([
    expect.stringMatching(/^Good: /),
    expect.stringMatching(/^Poor: /),
  ]);
});

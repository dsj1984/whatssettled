import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { topicOf } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const name = 'band-gaps.json';
const item = {
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/band-gaps/lists/${name}`,
  body: readFileSync(path.join(import.meta.dirname, 'lists', name), 'utf8'),
  context: {},
};
const pages = readItem(adapter, item).map((record) => emitFacts(adapter, record));
const topics = pages.map(({ statements }) => topicOf(statements[0]?.context_json ?? {}));

// Every compound in the file was measured, so there is no status word.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('says how often each compound was measured, and calls no page settled', () => {
  const entries = topics.flatMap((topic) => topic?.lists.flatMap((list) => list.entries) ?? []);
  expect(entries).toHaveLength(1467);
  expect(entries).toContainEqual({
    name: 'GaAs',
    text: '1.48 eV, the average of 25 measurements',
  });
  for (const { positions } of pages) expect(positions[0]?.value).toBe('partly_settled');
});

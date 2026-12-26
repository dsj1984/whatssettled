import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { topicOf } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const name = 'recall-investigations.json';
const item = {
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/recall-investigations/lists/${name}`,
  body: readFileSync(path.join(import.meta.dirname, 'lists', name), 'utf8'),
  context: {},
};
const pages = readItem(adapter, item).map((record) => emitFacts(adapter, record));
const topics = pages.map(({ statements }) => topicOf(statements[0]?.context_json ?? {}));

// Only investigations that ended in a recall are in the file, so there is no status word.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null, complete: true });

it('lists each investigation once, with its recall', () => {
  const entries = topics.flatMap((topic) => topic?.lists.flatMap((list) => list.entries) ?? []);
  expect(entries).toHaveLength(1416);
  for (const { at, text } of entries) expect(text).toContain(`recall ${at?.slice(0, 6)}`);
  expect(pages[0]).toMatchObject({
    page: {
      key: 'recall-investigation:brakes',
      title: 'Which US safety investigations of vehicle brakes led to a recall?',
      subfields: ['2213'],
    },
    positions: [{ value: 'solved_unspecified' }],
  });
});

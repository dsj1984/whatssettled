import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { topicOf } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const items = ['us-waters-a-to-m.json', 'us-waters-n-to-z.json'].map((name) => ({
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/us-waters/lists/${name}`,
  body: readFileSync(path.join(import.meta.dirname, 'lists', name), 'utf8'),
  context: {},
}));
const pages = items
  .flatMap((item) => readItem(adapter, item))
  .map((record) => emitFacts(adapter, record));

// The file only has waters that met the standards, so there is no status word.
describeAdapterContract(adapter, { fixtures: items, unknownStatus: null, complete: true });

it('has a page for each state, settled only in part', () => {
  expect(pages).toHaveLength(51);
  const virginia = pages.find((facts) => facts.page?.key === 'us-water:virginia');
  expect(virginia).toMatchObject({
    page: { title: 'Which polluted waters of Virginia meet the standards again?' },
    positions: [
      {
        value: 'partly_settled',
        original_word: '1,673 findings of pollution were lifted, and 9,311 still stand',
      },
    ],
  });
});

it('links each water to the page of the agency', () => {
  for (const { statements } of pages) {
    const topic = topicOf(statements[0]?.context_json ?? {});
    for (const { entries } of topic?.lists ?? [])
      for (const { at } of entries) expect(at).toMatch(/^[\w]+\/\S+$/);
  }
});

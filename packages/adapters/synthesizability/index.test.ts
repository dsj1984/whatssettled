import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'targets.csv',
  url: 'packages/adapters/synthesizability/table/targets.csv',
  body: readFileSync(path.join(import.meta.dirname, 'table/targets.csv'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace(',no,', ',maybe,') },
  complete: true,
});

/** How many compounds got each verdict, and what was said about one of them. */
const facts = readItem(adapter, item).map((record) => emitFacts(adapter, record));
const count = (value: string) =>
  facts.filter(({ positions }) => positions[0]?.value === value).length;
const about = (formula: string) =>
  facts.find(({ page }) => page?.names.includes(formula))?.positions[0];

describe('synthesizability', () => {
  it('has the numbers of the paper: 7 made, 2 with another structure and 7 not', () => {
    expect([count('confirmed'), count('mixed'), count('not_replicated')]).toEqual([7, 2, 7]);
  });

  it('keeps the remark that a sample was impure', () => {
    expect(about('Y2MnFeO6')?.original_word).toBe('Target formed. 3% purity');
  });
});

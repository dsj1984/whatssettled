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

describe('synthesizability', () => {
  it('has the numbers of the paper: 7 made, 2 with another structure and 7 not', () => {
    expect([count('confirmed'), count('mixed'), count('not_replicated')]).toEqual([7, 2, 7]);
  });

  it('keeps the remark that a sample was impure', () => {
    const page = facts.find(({ page }) => page?.names.includes('Y2MnFeO6'));
    expect(page?.statements[0]?.context_json.facts).toContainEqual({
      name: 'Note in the paper',
      value: '3% purity',
    });
  });
});

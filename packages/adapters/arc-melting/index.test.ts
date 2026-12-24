import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'targets.csv',
  url: 'packages/adapters/arc-melting/table/targets.csv',
  body: readFileSync(path.join(import.meta.dirname, 'table/targets.csv'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('Above-hull polymorph', 'Sideways polymorph') },
  complete: true,
});

/** How many compounds got each verdict, and what was said about one of them. */
const facts = readItem(adapter, item).map((record) => emitFacts(adapter, record));
const count = (value: string) =>
  facts.filter(({ positions }) => positions[0]?.value === value).length;
const about = (formula: string) =>
  facts.find(({ page }) => page?.names.includes(formula))?.positions[0];

describe('arc-melting', () => {
  it('counts five of the 34 as made, and one as made another way', () => {
    expect([count('confirmed'), count('mixed'), count('not_replicated')]).toEqual([5, 1, 28]);
  });

  it('keeps the words of the paper', () => {
    expect(about('LaRuC2')?.original_word).toBe(
      'Multiphase, on-hull structure not formed. Ru and probably La(OH)₃; on-hull structure absent',
    );
  });
});

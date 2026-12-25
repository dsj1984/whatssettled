import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'targets.csv',
  url: 'packages/adapters/high-entropy-oxides/table/targets.csv',
  body: readFileSync(path.join(import.meta.dirname, 'table/targets.csv'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('Mixture of phases', 'Maybe') },
  complete: true,
});

const facts = readItem(adapter, item).map((record) => emitFacts(adapter, record));
const count = (value: string) =>
  facts.filter(({ positions }) => positions[0]?.value === value).length;
const pageOf = (name: string) => facts.find(({ page }) => page?.names.includes(name));

describe('high-entropy-oxides', () => {
  it('has the numbers of the paper: 3 of 16 uniform, and one with its metals in order', () => {
    expect([count('confirmed'), count('mixed'), count('not_replicated')]).toEqual([3, 1, 12]);
  });

  it('counts a compound as made when one of two ways worked', () => {
    expect(pageOf('(AlCrFeGa)2O3')?.positions[0]).toMatchObject({
      value: 'confirmed',
      original_word: 'Phase pure HEO',
    });
  });
});

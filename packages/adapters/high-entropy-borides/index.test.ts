import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'targets.csv',
  url: 'packages/adapters/high-entropy-borides/table/targets.csv',
  body: readFileSync(path.join(import.meta.dirname, 'table/targets.csv'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace(',not tried', ',maybe') },
  complete: true,
});

const facts = readItem(adapter, item).map((record) => emitFacts(adapter, record));
const count = (value: string) =>
  facts.filter(({ positions }) => positions[0]?.value === value).length;
const pageOf = (name: string) => facts.find(({ page }) => page?.names.includes(name));

describe('high-entropy-borides', () => {
  it('has a page for each of the 126, and a result for four', () => {
    expect(new Set(facts.map(({ page }) => page?.key)).size).toBe(126);
    expect(pageOf('HfMoNbTaZrB10')?.positions[0]?.value).toBe('confirmed');
    expect(pageOf('CrNbTaTiWB10')?.positions[0]?.value).toBe('mixed');
    expect(pageOf('CrHfNbVZrB10')?.positions[0]?.value).toBe('not_replicated');
    expect(count('candidate')).toBe(123);
  });
});

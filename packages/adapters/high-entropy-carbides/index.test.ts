import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'targets.csv',
  url: 'packages/adapters/high-entropy-carbides/table/targets.csv',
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

describe('high-entropy-carbides', () => {
  it('has the numbers of the paper: 9 of 56 tried, and 6 of those uniform', () => {
    expect([count('confirmed'), count('not_replicated'), count('candidate')]).toEqual([6, 3, 47]);
  });

  it('names a compound by its metals, in both ways to write it', () => {
    expect(pageOf('HfNbTaTiZrC5')?.page).toMatchObject({
      key: 'material:mixed-carbide:Hf-Nb-Ta-Ti-Zr',
      title: 'Predicted material (HfNbTaTiZr)C',
    });
  });
});

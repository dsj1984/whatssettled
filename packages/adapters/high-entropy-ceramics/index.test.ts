import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'targets.csv',
  url: 'packages/adapters/high-entropy-ceramics/table/targets.csv',
  body: readFileSync(path.join(import.meta.dirname, 'table/targets.csv'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace(',single-phase,', ',maybe,') },
  complete: true,
});

const facts = readItem(adapter, item).map((record) => emitFacts(adapter, record));
const count = (value: string) =>
  facts.filter(({ positions }) => positions[0]?.value === value).length;

describe('high-entropy-ceramics', () => {
  it('has the marks of the table', () => {
    expect([count('confirmed'), count('not_replicated'), count('mixed')]).toEqual([44, 16, 4]);
  });

  it('has the 17 compounds that the authors made or tried themselves', () => {
    const own = facts.filter(({ statements }) =>
      JSON.stringify(statements).includes('By the authors of the paper'),
    );
    expect(own).toHaveLength(17);
  });

  it('keeps a boride and a carbide of the same metals apart', () => {
    const keys = facts.map(({ page }) => page?.key);
    expect(keys).toContain('material:mixed-carbide:Hf-Nb-Ta-Ti-Zr');
    expect(keys).toContain('material:mixed-boride:Hf-Nb-Ta-Ti-Zr');
    expect(new Set(keys).size).toBe(facts.length);
  });
});

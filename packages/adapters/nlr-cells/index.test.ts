import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'cells.xlsx.base64',
  url: 'https://www.nlr.gov/docs/libraries/pv/cell-efficiency-data-table.xlsx',
  body: readFileSync(
    path.join(import.meta.dirname, 'fixtures/cell-efficiency-data-table.xlsx'),
    'base64',
  ),
  context: {},
};

// Everything in the file is confirmed. It has no status words.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`no type ${id}`);
  return emitFacts(adapter, record);
};

describe('nlr-cells', () => {
  it('has a plain name for every type in the file', () => {
    expect(records).toHaveLength(28);
    expect(records.filter((each) => each.title?.includes('of the type'))).toEqual([]);
  });

  it('says what the best cell does, who made it and who measured it', () => {
    const facts = factsOf('hybrid-tandems-perovskite-si');
    expect(facts.statements[0]?.body).toBe(
      'The best confirmed result for perovskite and silicon tandem solar cells turns 35.5% of the sunlight into electricity.',
    );
    expect(facts.statements[0]?.context_json.facts).toEqual(
      expect.arrayContaining([
        { name: 'Made by', value: 'LONGi' },
        { name: 'Measured by', value: 'European Solar Test Installation' },
        { name: 'Measured in', value: 'April 2026' },
      ]),
    );
  });

  it('counts only results that beat all earlier ones', () => {
    for (const { fields } of records) {
      const all = [fields, ...(fields.earlier as { efficiency: number; day: string }[])];
      for (const [i, each] of all.slice(1).entries()) {
        expect(each.efficiency).toBeLessThan((all[i] as { efficiency: number }).efficiency);
      }
    }
  });

  it('says when the light was concentrated', () => {
    const facts = factsOf('iii-v-multijunction-cells-concentrator');
    expect(facts.statements[0]?.context_json.facts).toContainEqual({
      name: 'Light',
      value: '665 times normal sunlight',
    });
  });
});

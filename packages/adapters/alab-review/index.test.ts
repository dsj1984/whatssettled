import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'errors.csv',
  url: 'packages/adapters/alab-review/table/errors.csv',
  body: readFileSync(path.join(import.meta.dirname, 'table/errors.csv'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace(',1 2 3', ',1 2 9') },
  complete: true,
});

/** How many compounds got each verdict, and what was said about one of them. */
const facts = readItem(adapter, item).map((record) => emitFacts(adapter, record));
const count = (value: string) =>
  facts.filter(({ positions }) => positions[0]?.value === value).length;
const about = (formula: string) =>
  facts.find(({ page }) => page?.names.includes(formula))?.positions[0];

describe('alab-review', () => {
  it('has the numbers of Table I', () => {
    const errors = readItem(adapter, item).map((record) => String(record.fields.errors));
    const having = (error: string) => errors.filter((each) => each.includes(error)).length;
    // The table has 24 of error 3. One is about a compound that the A-Lab paper no longer has.
    expect(['1', '2', '3', '4'].map(having)).toEqual([18, 8, 23, 3]);
  });

  it('agrees about the compound without an error and the three known before', () => {
    expect([count('confirmed'), count('disputed')]).toEqual([4, 31]);
    expect(about('CaFe2P2O9')?.value).toBe('confirmed');
    expect(about('MnAgO2')?.original_word).toBe(
      'a very poor fit, such that the fitted model is meaningless … the compound is correctly identified but is already reported',
    );
  });

  it('never makes a page of its own', () => {
    expect(facts.every(({ page }) => page?.opens === false)).toBe(true);
  });
});

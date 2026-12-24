import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'targets.csv',
  url: 'packages/adapters/alab/table/targets.csv',
  body: readFileSync(path.join(import.meta.dirname, 'table/targets.csv'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace(',failed', ',melted') },
  complete: true,
});

/** How many compounds got each verdict, and what was said about one of them. */
const facts = readItem(adapter, item).map((record) => emitFacts(adapter, record));
const count = (value: string) =>
  facts.filter(({ positions }) => positions[0]?.value === value).length;
const about = (formula: string) =>
  facts.find(({ page }) => page?.names.includes(formula))?.positions[0];

describe('alab', () => {
  it('has the numbers of the corrected paper: 36 made, 4 unclear and 17 failed', () => {
    // Two of the 17 were made later with human help.
    expect([count('confirmed'), count('candidate'), count('not_replicated')]).toEqual([38, 4, 15]);
  });

  it('says so when a person had to help', () => {
    expect(about('Mg3NiO4')).toMatchObject({
      value: 'confirmed',
      original_word: expect.stringContaining('after people changed the steps'),
    });
  });

  it('names the prediction by its number, and not by its formula', () => {
    expect(facts.find(({ page }) => page?.names.includes('Mg3NiO4'))?.page).toMatchObject({
      key: 'material:mp-1099253',
      title: 'Predicted material Mg₃NiO₄',
    });
  });
});

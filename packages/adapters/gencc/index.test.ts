import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'submissions-export-csv',
  url: 'https://thegencc.org/download/action/submissions-export-csv?format=new',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/submissions.csv'), 'utf8'),
  context: {},
};
const facts = readItem(adapter, item).map((record) => emitFacts(adapter, record));

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('"Definitive"', '"Certain"') },
});

describe('gencc', () => {
  it('keeps the verdict of each group apart, on one page', () => {
    const pages = new Set(facts.map((each) => each.page?.key));
    const several = [...pages]
      .map((key) => facts.filter((each) => each.page?.key === key))
      .filter((verdicts) => verdicts.length > 1);
    expect(several.length).toBeGreaterThan(3);
    for (const verdicts of several) {
      expect(new Set(verdicts.map((each) => each.page?.title)).size).toBe(1);
      expect(verdicts.every((each) => each.positions[0]?.said_by)).toBe(true);
    }
  });

  it('puts every page under the rules for medicine', () => {
    expect(facts.every((each) => each.page?.subfields.includes('2716'))).toBe(true);
  });

  it('leaves out a link that one group alone finds likely, and keeps one that it is sure about', () => {
    const alone = facts.filter(
      (each) => facts.filter((other) => other.page?.key === each.page?.key).length === 1,
    );
    expect(alone.length).toBeGreaterThan(0);
    for (const { positions } of alone) {
      expect(positions[0]?.original_word).toMatch(
        /^(?:Definitive|Strong|(?:Refuted|Disputed) Evidence)$/,
      );
    }
  });

  it('drops a date that cannot be right', () => {
    const dates = facts.map((each) => each.positions[0]?.asserted_at);
    expect(dates).toContain(null);
    expect(dates.every((date) => date === null || (date ?? '') >= '2000')).toBe(true);
  });
});

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// The whole answer of the API, as it was on 2027-01-02.
const item = {
  name: 'page-00000.json',
  url: 'https://api.cpicpgx.org/v1/pair_view',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/pairs.json'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (title: string) => {
  const record = records.find((each) => each.title === title);
  if (!record) throw new Error(`${title} is missing`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll(/"cpiclevel": ?"B"/g, '"cpiclevel":"E"') },
});

it('asks whether a gene matters for a drug, and answers by the level', () => {
  expect(factsOf('Does the gene CYP2D6 matter for how atomoxetine works?')).toMatchObject({
    page: { key: 'gene-drug:cyp2d6-rxnorm-38400', subfields: ['3004', '1311'] },
    positions: [{ value: 'confirmed', original_word: 'Level A' }],
  });
});

it('confirms nothing by a level that waits for a full review', () => {
  const values = records
    .filter(({ fields }) => fields.provisional)
    .map((record) => emitFacts(adapter, record).positions[0]?.value);
  expect(values).toHaveLength(255);
  expect(values).not.toContain('confirmed');
});

it('has one page for each pair, without the retired ones', () => {
  const keys = records.map((record) => emitFacts(adapter, record).page?.key);
  expect(new Set(keys).size).toBe(570);
  expect(keys).toHaveLength(570);
});

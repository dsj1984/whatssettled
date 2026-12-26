import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const name = 'precursor-genome.json';
const item = {
  name,
  url: `https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/solid-reactions/answers/${name}`,
  body: readFileSync(path.join(import.meta.dirname, 'answers', name), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: {
    ...item,
    body: item.body.replace(/"verdict": "\w+"/, '"verdict": "unheard-of"'),
  },
  complete: true,
});

it('says that two solids reacted, and what they made', () => {
  const facts = factsOf('lbnl-a-lab-pg-1851');
  expect(facts).toMatchObject({
    page: {
      key: 'solid-reaction:lbnl-a-lab-pg-1851',
      title: 'Do indium oxide and zinc oxide react with each other at 1100 °C?',
      subfields: ['2505'],
    },
    positions: [{ value: 'confirmed', original_word: 'partially reacted' }],
  });
  expect(JSON.stringify(facts.statements)).toContain('Zn₁₅In₆O₂₄ (29%)');
});

it('says that two solids did not react with each other', () => {
  expect(factsOf('lbnl-a-lab-pg-2852').positions).toMatchObject([
    { value: 'not_replicated', original_word: 'unreacted' },
  ]);
  // The barium peroxide picked up carbon dioxide from the air, but none of the chromium.
  expect(factsOf('lbnl-a-lab-pg-0510').positions).toMatchObject([
    { value: 'not_replicated', original_word: 'transformed' },
  ]);
});

it('names a new compound exactly where a pair reacted, and asks nothing twice', () => {
  for (const { native_id, fields } of records) {
    const { details } = fields as { details: Record<string, string> };
    expect('New compounds of both' in details, native_id).toBe(fields.verdict !== 'not_found');
  }
  expect(new Set(records.map(({ title }) => title)).size).toBe(records.length);
});

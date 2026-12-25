import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const item = {
  name: 'jolma-2026.csv',
  url: 'https://github.com/dsj1984/whatssettled/blob/main/packages/adapters/gene-control-proteins/census/jolma-2026.csv',
  body: readFileSync(path.join(import.meta.dirname, 'census/jolma-2026.csv'), 'utf8'),
  context: {},
};

function factsOf(id: string) {
  const record = readItem(adapter, item).find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
}

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('Known motif', 'Suspected motif') },
  complete: true,
});

it('gives the letters where they were measured', () => {
  const facts = factsOf('ENSG00000102974');
  expect(facts).toMatchObject({
    page: { title: 'Which DNA does the human protein CTCF recognize?' },
    positions: [{ value: 'confirmed', original_word: 'Known motif' }],
  });
  expect(JSON.stringify(facts.statements)).toContain('Letters it prefers');
});

it('tells measured, worked out, unknown and unlikely apart', () => {
  const values = readItem(adapter, item).map(
    (record) => emitFacts(adapter, record).positions?.[0]?.value,
  );
  const count = (value: string) => values.filter((v) => v === value).length;
  expect(['confirmed', 'candidate', 'stated_open', 'not_replicated'].map(count)).toEqual([
    1317, 104, 135, 83,
  ]);
});

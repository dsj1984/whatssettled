import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, type FetchContext, type RawItem, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const body = readFileSync(path.join(import.meta.dirname, 'fixtures/variants.tsv'), 'utf8');
const fetched: RawItem[] = [];
const context = {
  http: { get: async () => ({ body }) },
  known: () => [],
} as unknown as FetchContext;
for await (const each of adapter.fetch(context)) fetched.push(each);
const [item] = fetched;
if (!item) throw new Error('Nothing was read');

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('"Benign"', '"Harmless"') },
});

const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

it('asks whether a change in a gene causes a disease, by the panel that judged it', () => {
  const id = 'CA114360/mondo-0009861/autosomal-recessive-inheritance';
  expect(factsOf(id)).toMatchObject({
    page: {
      key: `gene-variant:${id}`,
      title: 'Does the change c.1A>G (p.Met1Val) in the gene PAH cause phenylketonuria?',
      subfields: ['2716', '1311'],
    },
    actors: [{ name: 'ClinGen Phenylketonuria Expert Panel' }],
    positions: [{ value: 'confirmed', original_word: 'Pathogenic' }],
  });
});

it('keeps the last word of a panel, and nothing that it took back', async () => {
  const [head = '', first = ''] = body.split('\n');
  const names = head.split('\t');
  const change = (values: Record<string, string>) =>
    first
      .split('\t')
      .map((cell, i) => values[names[i] ?? ''] ?? cell)
      .join('\t');
  const later = change({ Assertion: 'Benign', 'Approval Date': '2099-01-01' });
  const gone = change({ 'Allele Registry Id': 'CA1', Retracted: 'true' });
  const http = { get: async () => ({ body: [head, later, first, gone].join('\n') }) };
  const read: RawItem[] = [];
  for await (const each of adapter.fetch({ http } as unknown as FetchContext)) read.push(each);
  expect(read.flatMap((each) => readItem(adapter, each))).toMatchObject([
    { fields: { verdict: 'Benign' } },
  ]);
});

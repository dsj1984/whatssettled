import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, type FetchContext, type RawItem, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const body = readFileSync(path.join(import.meta.dirname, 'fixtures/policy-items.json'), 'utf8');
const fetched: RawItem[] = [];
const context = {
  http: { get: async () => ({ body }) },
  known: () => [],
} as unknown as FetchContext;
for await (const each of adapter.fetch(context)) fetched.push(each);
const [item] = fetched;
if (!item) throw new Error('Nothing was read');

describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

it('asks whether a food has an effect, by the decision of the EU', () => {
  expect(factsOf('POL-HC-6358')).toMatchObject({
    page: {
      key: 'eu-health-claim:POL-HC-6358',
      title: 'Can copper contribute to normal energy-yielding metabolism?',
      subfields: ['2916'],
    },
    positions: [{ value: 'confirmed', original_word: 'Authorised', said_by: 'the-european-union' }],
  });
  expect(factsOf('POL-HC-7918')).toMatchObject({
    page: { title: 'Can selenium support the function of the heart and blood vessels?' },
    positions: [{ value: 'refuted', original_word: 'Non-authorised' }],
  });
});

it('quotes a claim that names no effect of its own', () => {
  expect(factsOf('POL-HC-6268').page?.title).toBe(
    'Is this claim about food true: “Calcium and vitamin D are needed for normal growth and development of bone in children”?',
  );
});

it('leaves out refusals that say nothing about the evidence', () => {
  const claims = JSON.parse(item.body) as { code: string; reasons: string[] }[];
  const other = claims.filter(({ reasons }) => reasons.includes('HC_RR_134'));
  const ids = records.map(({ native_id }) => native_id);
  for (const { code } of other) expect(ids).not.toContain(code);
  expect(claims.length).toBeGreaterThan(records.length);
});

it('goes by the claim that was allowed, on the page of the first one', () => {
  const claims = JSON.parse(item.body) as { code: string; status: string }[];
  const copper = claims.find(({ code }) => code === 'POL-HC-6358');
  const refused = {
    ...copper,
    code: 'POL-HC-1',
    status: 'HCCS_NON_AUTHORISED',
    reasons: ['HC_RR_24'],
  };
  const both = readItem(adapter, { ...item, body: JSON.stringify([refused, copper]) });
  expect(both).toMatchObject([{ native_id: 'POL-HC-1', fields: { status: 'HCCS_AUTHORISED' } }]);
});

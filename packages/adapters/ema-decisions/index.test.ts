import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, type FetchContext, type RawItem, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

const body = readFileSync(path.join(import.meta.dirname, 'fixtures/medicines.json'), 'utf8');
const fetched: RawItem[] = [];
const context = {
  http: { get: async () => ({ body }) },
  known: () => ['https://www.ema.europa.eu/en/medicines/human/EPAR/aspaveli'],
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
const idOf = (name: string) =>
  records.find(({ fields }) => fields.name === name)?.native_id ?? `the ID of ${name}`;

it('tells an early approval from a refusal', () => {
  expect(factsOf(idOf('Zolgensma'))).toMatchObject({
    page: { title: expect.stringMatching(/^Zolgensma, approved early in Europe in 2020: “/) },
    positions: [{ value: 'approved_early', original_word: 'Conditional approval' }],
    refs: [{ scheme: 'url', relation: 'same' }],
  });
  expect(factsOf(idOf('Kinselby'))).toMatchObject({
    page: { title: expect.stringMatching(/^Kinselby, turned down in Europe in 2026: “/) },
    positions: [{ value: 'refuted', original_word: 'Refused', asserted_at: '2026-08-21' }],
    refs: [],
  });
});

it('says that an approval ended, and gives no reason', () => {
  const { statements, positions } = factsOf(idOf('Lartruvo'));
  expect(positions).toMatchObject([{ value: 'approval_withdrawn' }]);
  expect(statements?.[0]?.context_json.facts).toEqual(
    expect.arrayContaining([{ name: 'Reason', value: 'The list does not give one' }]),
  );
});

it('sees that an approval we knew as early is now a standard one', () => {
  expect(factsOf(idOf('Aspaveli')).positions).toMatchObject([{ value: 'benefit_verified' }]);
});

it('leaves out ordinary approvals, copies of a drug and animals', () => {
  const names = records.map(({ fields }) => fields.name);
  for (const name of ['Adzynma', 'Fymskina', 'Porcilis Strep', 'SomaKit TOC', 'Yorlivi'])
    expect(names).not.toContain(name);
});

it('says when a medicine that was turned down got its approval later', async () => {
  const { data } = JSON.parse(body) as { data: Record<string, string>[] };
  const refusal = data.find((each) => each.name_of_medicine === 'Kinselby');
  const approval = (status: string) => ({
    ...refusal,
    medicine_status: status,
    opinion_status: 'Positive',
    marketing_authorisation_date: '02/03/2028',
    medicine_url: `${refusal?.medicine_url}-0`,
  });
  const readWith = async (status: string) => {
    const list = JSON.stringify({ data: [refusal, approval(status)] });
    const read: RawItem[] = [];
    const http = { get: async () => ({ body: list }) };
    for await (const each of adapter.fetch({ ...context, http } as unknown as FetchContext))
      read.push(each);
    const [record, ...others] = read.flatMap((each) => readItem(adapter, each));
    if (!record) throw new Error('Nothing was read');
    expect(others).toEqual([]);
    return emitFacts(adapter, record);
  };
  expect(await readWith('Authorised')).toMatchObject({
    page: {
      title: expect.stringMatching(
        /^Kinselby, turned down in Europe in 2026 and approved in 2028: “/,
      ),
    },
    positions: [
      {
        value: 'confirmed',
        original_word: 'Refused in 2026, approved in 2028',
        asserted_at: '2028-03-02',
      },
    ],
  });
  expect((await readWith('Withdrawn')).positions).toMatchObject([{ value: 'approval_withdrawn' }]);
});

it('still reads a record from before later approvals were noted', () => {
  const record = records.find(({ fields }) => fields.name === 'Kinselby');
  if (!record) throw new Error('Kinselby is missing');
  const { approved_later: _, ...fields } = record.fields;
  expect(emitFacts(adapter, { ...record, fields }).positions).toMatchObject([{ value: 'refuted' }]);
});

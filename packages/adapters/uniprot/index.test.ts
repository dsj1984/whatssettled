import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { cautionAbout, nameOf } from './proteins.ts';

const item = {
  name: 'proteins-001.tsv',
  url: 'https://example.org/proteins.tsv',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/proteins.tsv'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replace('Uncertain', 'Doubtful') },
});

const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find((each) => each.native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

it('asks whether a protein exists, and repeats what UniProt warns', () => {
  expect(factsOf('Q5H9B9')).toMatchObject({
    page: {
      key: 'protein:Q5H9B9',
      title: 'Does the human protein BMP-2-inducible kinase-like protein exist?',
      names: ['BMP-2-inducible kinase-like protein', 'BMP2KL'],
      opens: true,
    },
    statements: [
      {
        context_json: {
          facts: [
            { name: 'Gene', value: 'BMP2KL' },
            { name: 'What UniProt warns', value: 'Could be the product of a pseudogene.' },
          ],
        },
      },
    ],
    positions: [{ value: 'stated_open', original_word: 'Uncertain' }],
  });
});

it('calls a protein a candidate when only its gene is seen at work', () => {
  expect(factsOf('Q96BT1').positions).toMatchObject([
    { value: 'candidate', original_word: 'Evidence at transcript level' },
  ]);
});

it('calls a protein that was seen confirmed', () => {
  expect(factsOf('P01308')).toMatchObject({
    page: { opens: true },
    positions: [{ value: 'confirmed' }],
  });
});

it('keeps what sorts a protein into a group', () => {
  const fieldsOf = (id: string) => records.find((each) => each.native_id === id)?.fields;
  expect(fieldsOf('P01308')).toMatchObject({
    family: 'Insulin family',
    chromosome: '11',
    length: 110,
  });
  expect(fieldsOf('A0A075B6Y3')).toMatchObject({ family: null });
});

it('follows the pages to the last one', async () => {
  const second = 'https://rest.uniprot.org/second';
  const get = async (url: string) => ({
    status: 200,
    body: '',
    etag: null,
    next: url === second ? null : second,
  });
  const names: string[] = [];
  const items = adapter.fetch?.({ http: { get } } as never);
  if (!items) throw new Error('The adapter fetches nothing');
  for await (const { name } of items) names.push(name);
  expect(names).toEqual(['proteins-001.tsv', 'proteins-002.tsv']);
});

it.each([
  ['Insulin [Cleaved into: Insulin B chain; Insulin A chain]', 'Insulin'],
  [
    'DNA (cytosine-5)-methyltransferase 1 (Dnmt1) (EC 2.1.1.37)',
    'DNA (cytosine-5)-methyltransferase 1',
  ],
  ['Subunit rho-3 (GABA(A) receptor subunit rho-3) (GABA(C) receptor)', 'Subunit rho-3'],
  ['Putative monooxygenase [N-oxide-forming] 6 (FMO 6)', 'monooxygenase [N-oxide-forming] 6'],
  ['Putative uncharacterized protein C3orf49', 'C3orf49'],
  ['Protein HEPN1 (Cancer susceptibility gene HEPN1 protein)', 'HEPN1'],
  ['Protein Frey 1', 'Protein Frey 1'],
])('shortens %s', (names, name) => expect(nameOf(names)).toBe(name));

it('keeps only warnings about whether there is a protein', () => {
  const start = 'CAUTION: It is uncertain whether Met-1 or Met-7 is the initiator. {ECO:0000305}.';
  const pseudogene = 'CAUTION: Could be the product of a pseudogene. {ECO:0000305}.';
  expect(cautionAbout(`${start}; ${pseudogene}`)).toBe('Could be the product of a pseudogene.');
  expect(cautionAbout(start)).toBeNull();
});

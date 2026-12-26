import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';
import { changeName, diseaseName } from './wording.ts';

const item = {
  name: 'assertions.tsv',
  url: adapter.manifest.homeUrl,
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/assertions.tsv'), 'utf8'),
  context: {},
};

describeAdapterContract(adapter, {
  fixtures: [item],
  unknownStatus: { ...item, body: item.body.replaceAll('\tUncertain Significance\t', '\tOdd\t') },
});

const records = readItem(adapter, item);
const factsOf = (id: string) => {
  const record = records.find(({ native_id }) => native_id === id);
  if (!record) throw new Error(`${id} is missing`);
  return emitFacts(adapter, record);
};

it('asks what a change in a gene means for a cancer', () => {
  expect(factsOf('2')).toMatchObject({
    page: {
      key: 'cancer-variant:2',
      title: 'Does HER2 positive breast cancer with amplification of ERBB2 respond to trastuzumab?',
      subfields: ['2730', '1306'],
    },
    positions: [{ value: 'confirmed', original_word: 'Sensitivity/Response, Tier I - Level A' }],
  });
  expect(factsOf('85').page?.title).toBe(
    'Is systemic mastocytosis with the change D816V in KIT resistant to imatinib?',
  );
  expect(factsOf('203').positions).toMatchObject([{ value: 'candidate' }]);
  expect(factsOf('14').positions).toMatchObject([{ value: 'candidate' }]);
});

it('leaves out what is flagged, and what has no level', () => {
  const rows = item.body.trim().split('\n').slice(1);
  expect(rows.some((row) => row.endsWith('\ttrue'))).toBe(true);
  expect(records.some(({ native_id }) => native_id === '391')).toBe(false);
  expect(records).toHaveLength(rows.length - 2);
});

it('says so when the evidence speaks against a link', () => {
  const body = item.body.replaceAll('\tSupports\t', '\tDoes Not Support\t');
  const [record] = readItem(adapter, { ...item, body });
  if (!record) throw new Error('Nothing was read');
  expect(emitFacts(adapter, record).positions).toMatchObject([{ value: 'refuted' }]);
});

it('writes the names of changes and diseases in words', () => {
  expect(changeName('v::ALK Fusion')).toBe('a fusion of ALK with another gene');
  expect(changeName('A::B Fusion OR A::C Fusion')).toBe('the A::B fusion or the A::C fusion');
  expect(changeName('VPS18::NTRK3 e4::e1')).toBe('the VPS18::NTRK3 fusion (e4::e1)');
  expect(changeName('MYB Rearrangement')).toBe('a rearrangement of MYB');
  expect(diseaseName('Acute Myeloid Leukemia With T(8;21); (q22; Q22.1)')).toBe(
    'acute myeloid leukemia with t(8;21); (q22; q22.1)',
  );
  expect(diseaseName('Von Hippel-Lindau Disease')).toBe('von Hippel-Lindau disease');
});

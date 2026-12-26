import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { answersOf } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';
import { type ApprovedUse, brandOf, medicinesFor } from './medicines.ts';
import { rareGeneticDiseases } from './sources.ts';

const read = (name: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', name), 'utf8');

const diseases = rareGeneticDiseases({
  genes: read('genes.xml'),
  genetic: read('genetic.xml'),
  prevalence: read('prevalence.xml'),
  onset: read('onset.xml'),
  mondo: read('mondo.obo'),
});

const useOf = (medicine: string, use: string, more: Partial<ApprovedUse> = {}): ApprovedUse => ({
  agency: 'FDA',
  medicine,
  url: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${medicine.toLowerCase()}`,
  use,
  advanced: false,
  ...more,
});
const uses = [
  useOf('Procysbi', 'PROCYSBI is indicated for the treatment of nephropathic cystinosis.'),
  useOf('Scan', 'A scan agent for the diagnosis of Alexander disease.'),
  useOf('Other', 'Indicated for infections. Limitations of Use: not for Wolfram syndrome.'),
  useOf('Zolgensma', 'A gene therapy for the treatment of spinal muscular atrophy (SMA).', {
    advanced: true,
  }),
];
const found = medicinesFor(diseases, uses);

const item = {
  name: 'rare-diseases.json',
  url: 'https://www.orphadata.com/data/xml/en_product6.xml',
  body: JSON.stringify(
    diseases.map((disease) => ({
      ...disease,
      medicines: (found.get(disease.code) ?? []).map(({ use: _, ...medicine }) => medicine),
    })),
  ),
  context: {},
};

const more = { ...item, name: 'more.json', body: read('more.json') };
// The word is ours: whether a medicine was found.
describeAdapterContract(adapter, { fixtures: [item, more], unknownStatus: null });

const factsOf = (name: string) => {
  const record = readItem(adapter, item).find(({ title }) => title === name);
  if (!record) throw new Error(`${name} is missing`);
  return emitFacts(adapter, record);
};

describe('the lists of Orphanet and Mondo', () => {
  it('reads the genes, how common a disease is and when it begins', () => {
    expect(diseases.find(({ code }) => code === '3463')).toMatchObject({
      name: 'Wolfram syndrome',
      in_text: 'Wolfram syndrome',
      genes: expect.arrayContaining(['WFS1', 'CISD2']),
      inheritance: ['Autosomal recessive'],
      prevalence: '1-9 in 1,000,000 people worldwide',
      mondo: 'MONDO:0018105',
    });
  });

  it('starts a name with a small letter, unless it is the name of a person', () => {
    expect(diseases.map(({ in_text }) => in_text)).toEqual([
      'Alexander disease',
      'proximal spinal muscular atrophy',
      'cystinosis',
      'Treacher-Collins syndrome',
      'Wolfram syndrome',
    ]);
  });
});

describe('approved medicines', () => {
  it('goes by the uses that name the disease, and not by what a medicine is not for', () => {
    expect([...found].map(([code, list]) => [code, list.map(({ medicine }) => medicine)])).toEqual([
      ['70', ['Zolgensma']],
      ['213', ['Procysbi']],
    ]);
  });

  it('writes a brand without its strength, and not in capitals', () => {
    expect(brandOf('VOXZOGO 0.4mg')).toBe('Voxzogo');
    expect(brandOf('Imcivree')).toBe('Imcivree');
  });
});

describe('the page of a rare disease', () => {
  it('names the medicine and who approved it', () => {
    const { page, positions, actors, statements } = factsOf('Cystinosis');
    expect(page).toMatchObject({
      key: 'disease:mondo-0016239',
      title: 'Is there an approved medicine for cystinosis?',
    });
    expect(positions).toMatchObject([{ value: 'confirmed', original_word: 'Approved' }]);
    expect(actors).toMatchObject([{ name: 'US Food and Drug Administration' }]);
    expect(answersOf(statements[0]?.context_json ?? {})).toMatchObject([
      { question: 'Is the cause known?' },
      { question: 'Is a medicine approved for it?', kind: 'yes', answer: 'Yes: Procysbi.' },
    ]);
  });

  it('says that we found none, and that a gene is known', () => {
    const { positions, statements } = factsOf('Wolfram syndrome');
    expect(positions).toMatchObject([{ value: 'stated_open', original_word: 'None found' }]);
    expect(answersOf(statements[0]?.context_json ?? {})).toMatchObject([
      { kind: 'yes', answer: expect.stringMatching(/^Yes\. A change in one of these genes/) },
      { kind: 'no', answer: 'We found none. Other treatment may exist.' },
    ]);
  });

  it('shows a gene therapy as an answer of its own', () => {
    expect(
      answersOf(factsOf('Proximal spinal muscular atrophy').statements[0]?.context_json ?? {}).at(
        -1,
      ),
    ).toMatchObject({ question: 'Is a gene or cell therapy approved for it?', kind: 'yes' });
  });
});

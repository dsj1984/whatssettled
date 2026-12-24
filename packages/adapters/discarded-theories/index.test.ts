import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { expect, it } from 'vitest';
import { adapter } from './index.ts';

// The section, without its prose, which has another license.
const item = {
  name: 'Superseded_theories_in_science',
  url: 'https://en.wikipedia.org/wiki/Superseded_theories_in_science',
  body: readFileSync(path.join(import.meta.dirname, 'fixtures/theories.html'), 'utf8'),
  context: {},
};
const records = readItem(adapter, item);
const titles = records.map(({ title }) => title);
const factsOf = (title: string) => {
  const record = records.find((each) => each.title === title);
  if (!record) throw new Error(`${title} is missing`);
  return emitFacts(adapter, record);
};

// The section is the verdict, so there is no status word to be unknown.
describeAdapterContract(adapter, { fixtures: [item], unknownStatus: null });

it('files a theory by its section', () => {
  expect(factsOf('Phlogiston theory')).toMatchObject({
    page: { key: 'theory:phlogiston-theory', subfields: ['1606'] },
    positions: [{ value: 'discarded', original_word: 'discarded' }],
  });
  expect(factsOf('Luminiferous aether').page?.subfields).toEqual(['own:general-physics']);
});

it('puts health under the rules for medicine', () => {
  expect(factsOf('Miasma theory of disease').page?.subfields).toEqual(['2739']);
  expect(factsOf('Psychomotor patterning').page?.subfields).toEqual(['3203']);
});

it('leaves out people, and names that would mislead', () => {
  expect(item.body).toContain('Transmutation_of_species');
  expect(titles).not.toContain('Transmutation of species');
  expect(titles).not.toContain('John Dalton');
  expect(titles).not.toContain('Ptolemy');
});

it('has one page for a theory that is in two sections', () => {
  expect(titles.filter((title) => title === 'Caloric theory')).toHaveLength(1);
});

it('stops when the section is gone', () => {
  const body = item.body.replaceAll('id="Discarded_scientific_theories"', 'id="Other"');
  expect(() => adapter.parse({ ...item, body })).toThrow('has no section');
});

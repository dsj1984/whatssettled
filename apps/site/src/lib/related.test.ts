import type { JsonObject } from '@whatssettled/core';
import { describe, expect, it } from 'vitest';
import { DatasetBuilder } from '../fixtures/builder.ts';
import { SAMPLE_AS_OF } from '../fixtures/sample.ts';
import { connectionsOf } from './connections.ts';
import { indexDataset, must } from './dataset.ts';
import { relatedProblems } from './related.ts';
import { states } from './testing.ts';

type Page = [title: string, source: string, fields: JsonObject, field?: string];

/** With these, a word in two of the pages under test is rare, as it would be on the site. */
const OTHERS = ['Sunflowers', 'Pigeonholes', 'Knots', 'Lattices', 'Tilings', 'Percolation'].map(
  (title): Page => [title, 'some-list', {}],
);

/** Problems P1, P2 and so on, each with one record of one source. */
function relatedOf(pages: readonly Page[], id = 'P1') {
  const b = new DatasetBuilder(SAMPLE_AS_OF);
  b.field('mathematics', 'Mathematics', null, null);
  b.field('mathematics/number-theory', 'Number theory', '11', 'mathematics');
  b.field('mathematics/geometry', 'Geometry', '51', 'mathematics');
  b.field('medicine', 'Medicine', null, null);
  b.field('medicine/infections', 'Infections', null, 'medicine');
  for (const source of new Set(pages.map(([, name]) => name))) {
    b.source({ id: source, name: source, home_url: 'https://example.org', kind: 'registry' });
  }
  pages.forEach(([title, source, fields, field = 'mathematics/number-theory'], i) => {
    const n = i + 1;
    b.problem({
      id: `P${n}`,
      title,
      fields: [field],
      statements: [{ id: `S${n}`, label: 'The claim' }],
    });
    b.position({
      statement: `S${n}`,
      source,
      value: 'open',
      word: 'open',
      url: `https://example.org/${n}`,
      fields,
    });
  });
  const index = indexDataset(b.build(), { asOf: SAMPLE_AS_OF, sample: true });
  return relatedProblems(index, must(index.problems, id)).map(({ why, links }) => ({
    why,
    titles: links.map(({ title }) => title),
    notes: links.map(({ note }) => note),
  }));
}

describe('the page of a common disease', () => {
  const DISEASE: Page = ['Can malaria be cured?', 'medlineplus', {}, 'medicine/infections'];
  const DRUG = 'Example (examplin), approved early in 2001: “For malaria”';
  const drug: Page = [DRUG, 'fda-early-approvals', {}, 'medicine/infections'];

  it('comes first on a page that names the disease, and lists that page', () => {
    const pages = [DISEASE, drug, ...OTHERS];
    expect(relatedOf(pages, 'P2')[0]).toMatchObject({
      why: 'About malaria',
      titles: ['Can malaria be cured?'],
    });
    expect(relatedOf(pages)[0]).toMatchObject({ why: 'About malaria', titles: [DRUG] });
  });

  it('has nothing to do with proteins, other sciences or parts of words', () => {
    const others: Page[] = [
      ['Does the human protein Malaria receptor 1 exist?', 'uniprot', {}, 'medicine/infections'],
      ['Malaria numbers', 'some-list', {}],
      ['Is antimalarial cloth safe?', 'some-list', {}, 'medicine/infections'],
      ['Is malaria-like fever common?', 'some-list', {}, 'medicine/infections'],
    ];
    const groups = relatedOf([DISEASE, ...others, ...OTHERS]);
    expect(groups.map(({ why }) => why)).not.toContain('About malaria');
  });
});

describe('related problems', () => {
  it('put what a source records before words that both use', () => {
    const groups = relatedOf([
      ['Covering systems of congruences', 'erdos-db', { tags: ['covering systems'] }],
      ['Odd moduli', 'erdos-db', { tags: ['covering systems'] }],
      ['Congruences of partitions', 'kourovka', { posed_by: 'A. Example' }],
      ...OTHERS,
    ]);
    expect(groups[0]).toMatchObject({
      why: 'Also filed under “covering systems”',
      titles: ['Odd moduli'],
    });
    expect(groups[1]).toMatchObject({
      why: 'On a similar topic',
      titles: ['Congruences of partitions'],
      notes: ['Both mention “congruences”'],
    });
  });

  it('list the planets of a star in order, also when two catalogs name them', () => {
    const groups = relatedOf([
      ['Star-9 c', 'nasa-exoplanets', { star: 'Star-9' }],
      ['Star-9 d', 'exoplanet-eu', { star: 'Star-9 A' }],
      ['Star-9 b', 'nasa-exoplanets', { star: 'Star-9' }],
      ['Star-10 b', 'nasa-exoplanets', { star: 'Star-10' }],
    ]);
    expect(groups[0]).toMatchObject({
      why: 'Around the same star, Star-9',
      titles: ['Star-9 b', 'Star-9 d'],
    });
  });

  it('do not relate theorems of different fields by the name of a person', () => {
    const pages = (field: string): Page[] => [
      ['Gauss–Lucas theorem', 'thousand-theorems', {}],
      ['Gauss–Bonnet theorem', 'thousand-theorems', {}, field],
      ...OTHERS,
    ];
    const isAlike = (field: string) =>
      relatedOf(pages(field)).some(({ why }) => why === 'On a similar topic');
    expect(isAlike('mathematics/geometry')).toBe(false);
    expect(isAlike('mathematics/number-theory')).toBe(true);
  });

  it('fall back to the field, and to nothing for a problem that is alone', () => {
    expect(
      relatedOf([
        ['Sunflowers', 'erdos-db', {}],
        ['Pigeonholes', 'erdos-db', {}],
      ]),
    ).toMatchObject([{ why: 'Also in Number theory', titles: ['Pigeonholes'] }]);
    expect(relatedOf([['Sunflowers', 'erdos-db', {}]])).toEqual([]);
  });

  it('are few, are other pages that exist, and are listed once', () => {
    const active = states.data.problems.filter((p) => p.lifecycle === 'active');
    const paths = new Set(active.map((p) => `/p/${p.id}-${p.slug}`));
    for (const problem of active) {
      const groups = relatedProblems(states, problem);
      const links = groups.flatMap((group) => group.links.map((link) => link.path));
      expect(groups.length).toBeLessThanOrEqual(4);
      expect(links.length).toBeLessThanOrEqual(6);
      expect(new Set(links).size).toBe(links.length);
      expect(links).not.toContain(`/p/${problem.id}-${problem.slug}`);
      expect(links.filter((path) => !paths.has(path))).toEqual([]);
    }
  });
});

describe('connections', () => {
  it('do not depend on what a source leaves out or changes', () => {
    expect(connectionsOf('a-new-source', { star: 'Star-9' }, 'A title')).toEqual([]);
    expect(connectionsOf('nasa-exoplanets', {}, 'A title')).toEqual([]);
    expect(connectionsOf('erdos-db', { tags: 'primes', oeis: [7] }, 'A title')).toEqual([]);
  });

  it('put periods in the order of time', () => {
    const at = (span: string) =>
      connectionsOf('periodo', { places: ['Cyprus'], span }, 'A period')[0]?.at;
    expect([at('1400 BC to 1300 BC'), at('300 BC to AD 100'), at('AD 1861 to AD 1865')]).toEqual([
      -1400, -300, 1861,
    ]);
  });
});

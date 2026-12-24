import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emitFacts, readItem } from '@whatssettled/adapter-kit';
import { describeAdapterContract } from '@whatssettled/adapter-kit/contract';
import { describe, expect, it } from 'vitest';
import { adapter } from './index.ts';

const real = readFileSync(path.join(import.meta.dirname, 'fixtures/periods.json'), 'utf8');
const dataset = (body = real) => ({
  name: 'd.json',
  url: 'https://data.perio.do/d.json',
  body,
  context: {},
});

// It has definitions and no status words.
describeAdapterContract(adapter, { fixtures: [dataset()], unknownStatus: null });

interface Written {
  by: string;
  start: [label: string, iso: string];
  stop: [label: string, iso: string];
  label?: string;
  place?: string;
  area?: string;
  year?: string;
  derivedFrom?: string;
}

/** Invented definitions, each from a work of its own. */
function read(...definitions: Written[]) {
  const authorities = definitions.map((each, i) => [
    `w${i}`,
    {
      source: { title: `Work ${i}`, yearPublished: each.year, creators: [{ name: each.by }] },
      periods: {
        [`p${i}`]: {
          id: `p${i}`,
          label: each.label ?? 'Old Kingdom',
          start: { label: each.start[0], in: { year: each.start[1] } },
          stop: { label: each.stop[0], in: { year: each.stop[1] } },
          spatialCoverage: [{ label: each.place ?? 'Egypt' }],
          spatialCoverageDescription: each.area,
          derivedFrom: each.derivedFrom,
        },
      },
    },
  ]);
  return readItem(
    adapter,
    dataset(JSON.stringify({ authorities: Object.fromEntries(authorities) })),
  );
}
const gates: Written = {
  by: 'Gates, Charles',
  start: ['ca. 2670 BC', '-2669'],
  stop: ['2181 BC', '-2180'],
  year: '2003',
};
const baines: Written = {
  by: 'Baines, John',
  start: ['2575 BC', '-2574'],
  stop: ['2134 BC', '-2133'],
  year: '1980',
};

describe('periodo', () => {
  it('leaves out dates whose minus sign was forgotten', () => {
    const typo: Written = { ...gates, by: 'Oxford', stop: ['2150', '2150'] };
    const authors = read(gates, baines, typo).map(({ fields }) => fields.by);
    expect(authors.sort()).toEqual(['Baines', 'Gates']);
  });

  it('puts two authors who date the same period on one page', () => {
    const facts = read(gates, baines).map((record) => emitFacts(adapter, record));
    expect(facts.map(({ page }) => [page?.key, page?.title, page?.opens])).toEqual([
      ['period:old-kingdom:egypt', 'Old Kingdom (Egypt)', true],
      ['period:old-kingdom:egypt', 'Old Kingdom (Egypt)', true],
    ]);
    expect(facts[0]?.positions[0]).toMatchObject({
      original_word: '2670 BC to 2181 BC',
      said_by: 'gates',
      asserted_at: '2003',
    });
  });

  it('opens no page for one author, or for two books by the same one', () => {
    expect(read(gates)).toEqual([]);
    expect(read({ ...gates, year: '1995' }, gates)).toEqual([]);
    const years = read({ ...gates, year: '1995' }, gates, baines).map(({ fields }) => fields.year);
    expect(years.sort()).toEqual(['1980', '2003']);
  });

  it('does not count a definition that was taken over from another one', () => {
    expect(read(gates, { ...baines, derivedFrom: 'p0' })).toEqual([]);
  });

  it('does not compare two periods that only share a name', () => {
    const jin = { ...gates, label: 'Jin Dynasty', place: 'China' };
    const west: Written = { ...jin, start: ['265', '0265'], stop: ['420', '0420'] };
    const east: Written = { ...jin, by: 'Museum', start: ['1115', '1115'], stop: ['1234', '1234'] };
    expect(read(west, east)).toEqual([]);
  });

  it('keeps a narrower area apart, and drops one that only repeats the place', () => {
    const nubia = { ...gates, area: 'Nubia' };
    const keys = read({ ...gates, area: 'Egypt' }, baines, nubia, { ...nubia, by: 'Museum' }).map(
      (record) => emitFacts(adapter, record).page?.key,
    );
    expect([...new Set(keys)].sort()).toEqual([
      'period:old-kingdom:egypt',
      'period:old-kingdom:egypt:nubia',
    ]);
  });

  it.each<[string, string, string]>([
    ['2670 BC', '-2669', '2670 BC'],
    ['-2670', '-2670', '2670 BC'],
    ['3rd millennium', '-2999', '3000 BC'],
    ['500,000 BP', '-498050', '498000 BC'],
  ])('reads the start "%s" (%s) as %s', (label, iso, expected) => {
    const spans = read({ ...gates, start: [label, iso] }, baines).map(({ fields }) => fields.span);
    expect(spans).toContain(`${expected} to 2181 BC`);
  });

  it('leaves out a period without dates, and one that ends before it starts', () => {
    expect(read({ ...gates, stop: ['2690 BC', '-2689'] }, baines)).toEqual([]);
  });
});

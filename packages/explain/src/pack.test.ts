import { describe, expect, it } from 'vitest';
import { ExtraReading } from './extra-reading.ts';
import { buildPack, linksOf, namedParts, partsOf } from './pack.ts';
import type { Reference } from './references.ts';
import { ARTICLE, fakeReader, putInWords, sampleData } from './testing.ts';
import { CurrentVersions } from './versions.ts';

const wiki = (name: string) => `https://en.wikipedia.org/wiki/${name}`;

function build(data = sampleData(), links: string[] = [], text = 'Short.') {
  const problem = data.problems[0];
  if (!problem) throw new Error('No problem');
  const extra = new ExtraReading(
    links.length > 0 ? [{ problem: problem.title, read: links }] : [],
    data,
  );
  const reader = fakeReader({
    read: async (url): Promise<Reference> => ({ ...ARTICLE, url, title: url, text }),
  });
  return buildPack(problem, data, new CurrentVersions(data), extra, reader);
}

describe('namedParts', () => {
  it('leaves out the one question of a list, because its page has no parts to tell apart', () => {
    expect(namedParts(['S1'], 'posed')).toEqual([]);
    expect(namedParts(['S1', 'S2'], 'posed')).toEqual(['S1', 'S2']);
    expect(namedParts(['S1'], 'formal')).toEqual(['S1']);
  });
});

describe('buildPack', () => {
  it('makes one entry of the statements on one page', async () => {
    const pack = await build();
    expect(pack.entries.map((entry) => entry.id)).toEqual(['formal', 'wikipedia']);
    expect(pack.entries[0]?.text).toContain('Statement S11: Counting part');
    expect(pack.entries[0]?.text).toContain('Statement S12: Full formula');
  });

  it('puts chosen reading first, stops at five and cuts long texts', async () => {
    const links = ['A', 'B', 'C', 'D', 'E', 'F'].map(wiki);
    const { entries } = await build(sampleData(), links, 'word\n'.repeat(10_000));
    const references = entries.filter((entry) => entry.kind === 'reference');
    expect(references.map((entry) => entry.url)).toEqual(links.slice(0, 5));
    expect(references[0]?.text.length).toBeLessThan(18_100);
    expect(references[1]?.text.length).toBeLessThan(7_100);
    expect(references[1]?.text).toContain('left out');
  });

  it('says that a negation records an answer, so that the text asks for what was disproved', async () => {
    const data = sampleData();
    const row = data.statement_versions.find((each) => each.statement_id === 'S11');
    if (!row) throw new Error('The sample has changed');
    row.context_json.negated = true;
    expect((await build(data)).entries[0]?.text).toContain('part of what the problem claims');
    data.positions.push({
      id: 'o_1',
      statement_id: 'S11',
      source_id: 'formal-conjectures',
      value: 'disproved',
      original_word: 'research solved',
      match_rule: 'A1',
      said_by: null,
      derived_from_position: null,
      source_record_version_id: null,
      source_url: 'https://example.org/S11',
      asserted_at: null,
      observed_at: '2026-12-24T00:00:00.000Z',
    });
    expect((await build(data)).entries[0]?.text).toContain('only records an answer');
  });

  it('uses the words of a source, or only the title, where nothing is formal', async () => {
    const data = sampleData();
    putInWords(data, 'P1');
    const second = data.statement_versions.find((each) => each.statement_id === 'S12');
    Object.assign(second ?? {}, { body: null });
    const { entries, wording } = await build(data);
    expect(wording).toBe('words');
    expect(entries[0]).toMatchObject({ id: 'question', kind: 'question' });
    // One statement has a text we may show, and the other only its title.
    expect(entries[0]?.text).toBe(
      [
        'Statement S11: Counting part\nWhat is S11?\nYear: 1977',
        'Statement S12: Full formula\nThe list gives only the title above.\nYear: 1977',
      ].join('\n\n'),
    );
  });

  it('has the same hash for the same texts, and another when one changes', async () => {
    expect((await build()).sha256).toBe((await build()).sha256);
    expect((await build(sampleData(), [], 'Edited.')).sha256).not.toBe((await build()).sha256);
  });
});

describe('partsOf', () => {
  it('leaves variants and removed statements to the page', () => {
    const data = sampleData();
    Object.assign(data.statements[0] ?? {}, { role: 'variant' });
    const ids = () =>
      partsOf('P1', data, new CurrentVersions(data)).map((part) => part.statement.id);
    expect(ids()).toEqual(['S12']);
    Object.assign(data.statements[1] ?? {}, { lifecycle: 'removed' });
    expect(ids()).toEqual([]);
  });

  it('leaves out words where another statement is formal', () => {
    const data = sampleData();
    const first = data.statement_versions.find((each) => each.statement_id === 'S11');
    Object.assign(first ?? {}, { kind: 'natural', language: 'en' });
    const parts = partsOf('P1', data, new CurrentVersions(data));
    expect(parts.map((part) => part.statement.id)).toEqual(['S12']);
  });
});

describe('linksOf', () => {
  it('leads with the article named like the problem and skips what we cannot read', () => {
    const data = sampleData();
    const references = [
      'https://arxiv.org/abs/2007.03528',
      wiki("Landau's_problems"),
      'https://www.erdosproblems.com/3',
      wiki("Goldbach's_conjecture"),
    ];
    for (const row of data.source_record_versions) row.fields_json = { references };
    const versions = new CurrentVersions(data);
    const links = linksOf('Goldbach’s conjecture', partsOf('P1', data, versions), versions);
    expect(links).toEqual([references[3], references[1], references[0]]);
  });
});

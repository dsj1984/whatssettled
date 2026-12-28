import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ExtraReading, readExtraReading } from './extra-reading.ts';
import { selectQuestions } from './questions/select.ts';
import { emptyQuestionState } from './questions/state.ts';
import { MAX_EXPLAINED, selectProblems } from './select.ts';
import { emptyState } from './state.ts';
import { putInWords, sampleData } from './testing.ts';
import { CurrentVersions } from './versions.ts';
import { findWellKnown, readWellKnown } from './well-known.ts';

function select(
  data = sampleData(5),
  limit = 10,
  wellKnown: string[] = [],
  more?: ReadonlySet<string>,
) {
  return selectProblems(
    data,
    emptyState(),
    new CurrentVersions(data),
    new ExtraReading([], data),
    { formal: 'v1', words: 'w1', posed: 'p1' },
    limit,
    wellKnown,
    more,
  ).map((each) => [each.problem_id, each.reason]);
}

describe('selectProblems', () => {
  it('takes featured problems, then disagreements, prizes and articles', () => {
    const data = sampleData(5);
    for (const problem of data.problems) {
      if (problem.id !== 'P5') problem.featured_rank = null;
    }
    data.discrepancies.push({
      id: 'd1',
      statement_id: 'S41',
      type: 'stale_copy',
      left_position: null,
      right_ref: 'x',
      first_seen: '2026-12-24T00:00:00Z',
      closed_at: null,
      rule_version: 1,
    });
    data.prizes.push({
      id: 'prize',
      statement_id: 'S31',
      name: 'Prize',
      amount: 100,
      currency: 'USD',
      body_id: null,
      source_url: 'https://example.com',
    });
    expect(select(data)).toEqual([
      ['P5', 'featured'],
      ['P4', 'disagreement'],
      ['P3', 'prize'],
      ['P1', 'article'],
      ['P2', 'article'],
    ]);
    expect(select(data, 2)).toHaveLength(2);
    expect(select(data, 4, ['P2', 'P5', 'P1'])).toEqual([
      ['P5', 'featured'],
      ['P2', 'well known'],
      ['P1', 'well known'],
      ['P4', 'disagreement'],
    ]);
  });

  it('leaves out medicine, which needs a reader with medical training', () => {
    const data = sampleData(2);
    data.fields.push({
      id: 'medicine',
      parent_id: null,
      name: 'Medicine',
      scheme_code: null,
      openalex_id: 'fields/27',
      tier: 'empirical',
    });
    data.problem_fields.push({ problem_id: 'P1', field_id: 'medicine' });
    expect(select(data).map(([id]) => id)).toEqual(['P2']);
    const versions = new CurrentVersions(data);
    const basis = new Map(['P1', 'P2'].map((id) => [id, []]));
    const questions = selectQuestions(data, emptyQuestionState(), basis, versions, 'v1');
    expect(questions.map((each) => each.problem_id)).toEqual(['P2']);
  });

  it('leaves out merged problems and ones without a formal statement', () => {
    const data = sampleData(2);
    Object.assign(data.problems[0] ?? {}, { lifecycle: 'merged', successor_id: 'P2' });
    for (const version of data.statement_versions) {
      if (version.statement_id.startsWith('S2')) version.body = null;
    }
    expect(select(data)).toEqual([]);
  });
});

describe('selectProblems outside mathematics', () => {
  function inWords(problems: number) {
    const data = sampleData(problems);
    for (const { id } of data.problems) putInWords(data, id);
    for (const problem of data.problems) problem.featured_rank = null;
    return data;
  }

  it('takes only what was chosen by hand', () => {
    expect(select(inWords(3), 10, ['P3'])).toEqual([['P3', 'well known']]);
  });

  it('has a number of its own, which mathematics can neither use nor lose', () => {
    const data = sampleData(700);
    const ids = data.problems.map((problem) => problem.id);
    for (const problem of data.problems) problem.featured_rank = null;
    for (const id of ids.slice(0, 160)) putInWords(data, id);
    const chosen = select(data, MAX_EXPLAINED, ids).map(([id]) => Number(id?.slice(1)));
    expect(chosen.filter((n) => n > 160)).toHaveLength(502);
    expect(chosen).toHaveLength(502 + 152);
  });

  it('gives the long list a number of its own, whatever the wording', () => {
    const data = sampleData(700);
    const ids = data.problems.map((problem) => problem.id);
    for (const problem of data.problems) problem.featured_rank = null;
    for (const id of ids.slice(0, 160)) putInWords(data, id);
    const chosen = select(data, MAX_EXPLAINED, ids, new Set(ids.slice(140))).map(([id]) => id);
    expect(chosen).toEqual(ids);
  });
});

describe('findWellKnown', () => {
  it('keeps the order, and reports names that fit no problem', () => {
    const names = ['Problem 3', 'Missing', 'BSD.S11', 'problem 3'];
    expect(findWellKnown(names, sampleData(3))).toEqual({
      ids: ['P3', 'P1'],
      unmatched: ['Missing'],
    });
  });

  it('can read the real file, which names nothing twice', async () => {
    const file = path.resolve(import.meta.dirname, '../../../curation/well-known.yaml');
    const names = await readWellKnown(file);
    expect(names.length).toBeGreaterThan(0);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('ExtraReading', () => {
  it('finds a problem by name, and reports names that fit none or several', () => {
    const data = sampleData(3);
    const read = ['https://en.wikipedia.org/wiki/Number'];
    data.aliases.push(
      { problem_id: 'P1', alias: 'Twin', norm: 'twin', kind: 'name' },
      { problem_id: 'P2', alias: 'Twin', norm: 'twin', kind: 'name' },
    );
    const extra = new ExtraReading(
      ['problem  3', 'BSD.S11', 'Twin', 'Missing'].map((problem) => ({ problem, read })),
      data,
    );
    expect(extra.linksFor('P3')).toEqual(read);
    expect(extra.linksFor('P1')).toEqual(read);
    expect(extra.unmatched).toEqual(['Twin', 'Missing']);
  });

  it.each(['references.yaml', 'well-known-fields.yaml', 'well-known-more.yaml'])(
    'can read %s',
    async (name) => {
      const file = path.resolve(import.meta.dirname, '../../../curation', name);
      const names = (await readExtraReading(file)).map((each) => each.problem);
      expect(names.length).toBeGreaterThan(0);
      expect(new Set(names).size).toBe(names.length);
    },
  );
});

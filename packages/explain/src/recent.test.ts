import type { Dataset } from '@whatssettled/core';
import { expect, it } from 'vitest';
import { ExtraReading } from './extra-reading.ts';
import { leftForRecent } from './money.ts';
import { pickRecent, recentProblems } from './recent.ts';
import { selectProblems } from './select.ts';
import { emptyState } from './state.ts';
import { goodDraft, putInWords, sampleData } from './testing.ts';
import { CurrentVersions } from './versions.ts';

const LATER = '2027-01-05T00:00:00Z';

function find(data: Dataset): string[] {
  return recentProblems(data, new CurrentVersions(data)).map((each) => each.problem_id);
}

function settle(data: Dataset, problem: string, before: string): void {
  for (const { id } of data.statements.filter((row) => row.problem_id === problem)) {
    data.statement_status.push({
      statement_id: id,
      headline_rule: 'H16',
    } as Dataset['statement_status'][number]);
    data.changes.push({
      id: `h_${id}`,
      statement_id: id,
      at: LATER,
      kind: 'headline',
      before_text: before,
      after_text: 'Settled, according to a list.',
      source_url: 'https://example.com',
    });
  }
}

function dateOf(data: Dataset, problem: string, created_at: string): void {
  Object.assign(data.problems.find((row) => row.id === problem) ?? {}, { created_at });
}

it('finds new problems with an article and newly settled ones, those first', () => {
  const data = sampleData(5);
  expect(find(data)).toEqual([]);
  dateOf(data, 'P2', LATER);
  settle(data, 'P4', 'Open. We know of no claimed proof.');
  settle(data, 'P5', 'Settled, according to another list.');
  expect(find(data)).toEqual(['P4', 'P2']);
});

it('leaves out a new problem without an article, however it is worded', () => {
  const data = sampleData(2);
  for (const id of ['P1', 'P2']) {
    dateOf(data, id, LATER);
    putInWords(data, id);
  }
  for (const row of data.source_record_versions) row.fields_json = {};
  for (const row of data.statement_versions.filter((each) => each.statement_id < 'S2')) {
    row.context_json = {};
  }
  expect(find(data)).toEqual(['P2']);
  const [found] = recentProblems(data, new CurrentVersions(data));
  expect(found?.links).toHaveLength(1);
});

it('leaves out a problem that had a text before it was settled', () => {
  const data = sampleData(1);
  settle(data, 'P1', 'Open. We know of no claimed proof.');
  const row: Dataset['explanations'][number] = {
    id: 'P1.en.v1',
    problem_id: 'P1',
    language: 'en',
    version: 1,
    body_json: goodDraft(),
    citations_json: [],
    based_on_json: [],
    state: 'ai_checked',
    model: null,
    prompt_version: null,
    reviewer_id: null,
    created_at: LATER,
  };
  data.explanations.push(row);
  expect(find(data)).toEqual(['P1']);
  row.created_at = '2026-12-26T00:00:00Z';
  expect(find(data)).toEqual([]);
});

it('starts on them only when asked, outside every other limit', () => {
  const data = sampleData(2);
  for (const row of data.problems) row.featured_rank = null;
  dateOf(data, 'P2', LATER);
  const versions = new CurrentVersions(data);
  const found = recentProblems(data, versions);
  const all = new Set(found.map((each) => each.problem_id));
  const select = (start: ReadonlySet<string>) =>
    selectProblems(
      data,
      emptyState(),
      versions,
      new ExtraReading([], data, found),
      { formal: 'v1', words: 'w1' },
      1,
      [],
      new Set(),
      { all, start },
    ).map((each) => [each.problem_id, each.reason]);
  expect(select(new Set())).toEqual([['P1', 'article']]);
  expect(select(pickRecent(data, emptyState(), found))).toEqual([
    ['P1', 'article'],
    ['P2', 'recent'],
  ]);
});

it('allows $20 in a calendar month, and never more than what was left', () => {
  const charge = (submitted_at: string, usd: number) => ({
    submitted_at,
    reserved_usd: usd,
    settled: { usd },
    round: 'recent' as const,
  });
  const now = new Date('2027-01-15T09:00:00Z');
  const spent = [charge('2026-12-28T00:00:00Z', 15), charge('2027-01-01T09:00:00Z', 12)];
  expect(leftForRecent(spent, now)).toBe(8);
  expect(leftForRecent([charge('2026-12-28T00:00:00Z', 250), ...spent.slice(1)], now)).toBe(-7);
  expect(leftForRecent([{ ...charge('2027-01-01T00:00:00Z', 9), round: undefined }], now)).toBe(20);
});

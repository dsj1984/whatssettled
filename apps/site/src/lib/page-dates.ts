import type { Claim, Problem, Statement } from '@whatssettled/core';
import type { SiteIndex } from './dataset.ts';
import type { FoundPaper } from './papers.ts';
import { perIndex } from './per-index.ts';
import { healthOf } from './source-health.ts';

/** When we last read a source without trouble. */
export interface SourceCheck {
  name: string;
  at: string;
}

/**
 * The last good check of every source, by ID. It is kept apart from the problems, because it
 * changes with every run and most problems do not. Our own notes are not a source that can
 * have news, so they are left out.
 */
export const sourceChecks = perIndex((index): Record<string, SourceCheck> => {
  const read = index.data.sources.filter(
    ({ kind, state }) => kind !== 'curated' && (state === 'live' || state === 'degraded'),
  );
  return Object.fromEntries(
    read.flatMap((source) => {
      const { lastGood } = healthOf(source, index.runsBySource.get(source.id) ?? [], index.asOf);
      return lastGood ? [[source.id, { name: source.name, at: lastGood }]] : [];
    }),
  );
});

/** Oldest first: a page is only as fresh as the source that was checked longest ago. */
export function checksOf(
  checks: Readonly<Record<string, SourceCheck>>,
  sourceIds: readonly string[],
): SourceCheck[] {
  return sourceIds
    .flatMap((id) => checks[id] ?? [])
    .toSorted((a, b) => a.at.localeCompare(b.at) || a.name.localeCompare(b.name, 'en'));
}

const changesByStatement = perIndex((index) => {
  const latest = new Map<string, string>();
  for (const { statement_id: id, at } of index.data.changes) {
    if (at > (latest.get(id) ?? '')) latest.set(id, at);
  }
  return latest;
});

export interface PageDates {
  /** The sources whose word is on the page. */
  sources: string[];
  /** When something on the page last changed, or when the page was made. */
  lastChanged: string;
}

/** `written` holds the dates of our own texts that the page shows. */
export function pageDates(
  index: SiteIndex,
  problem: Problem,
  statements: readonly Statement[],
  claims: Iterable<Claim>,
  papers: readonly FoundPaper[],
  written: readonly string[],
): PageDates {
  const sources = new Set<string>();
  const dates = [problem.created_at, ...written];
  const addRecord = (recordId: string | null) => {
    if (recordId) sources.add(recordId.slice(0, recordId.indexOf(':')));
  };
  const changes = changesByStatement(index);
  const corrected = (id: string) =>
    (index.correctionsBySubject.get(id) ?? []).map((row) => row.corrected_at);

  dates.push(...corrected(problem.id));
  for (const { id } of statements) {
    dates.push(changes.get(id) ?? '', ...corrected(id));
    for (const position of index.positionsByStatement.get(id) ?? []) {
      sources.add(position.source_id);
      dates.push(position.observed_at);
    }
    for (const version of index.versionsByStatement.get(id) ?? []) {
      addRecord(version.source_record_version_id);
      dates.push(version.created_at);
    }
  }
  for (const claim of claims) {
    addRecord(claim.source_record_id);
    for (const row of index.assertionsByClaim.get(claim.id) ?? []) {
      addRecord(row.source_record_version_id);
      dates.push(row.observed_at);
    }
  }
  for (const { paper } of papers) {
    sources.add(paper.source_id);
    dates.push(paper.found_at);
  }
  // Both ends in the same form, because some dates have milliseconds and some do not.
  const last = Math.max(...dates.filter(Boolean).map((date) => Date.parse(date)));
  return { sources: [...sources].sort(), lastChanged: new Date(last).toISOString() };
}

import type { Assertion, Change, Position } from '@whatssettled/core';
import { must, type SiteIndex } from './dataset.ts';
import type { FoundPaper } from './papers.ts';
import { perIndex } from './per-index.ts';
import { headlineOf } from './status.ts';

const DAY = 24 * 60 * 60 * 1000;
/** Headlines are computed at the end of the run that read the news, so little lies between. */
const RUN = 2 * DAY;
/** An older event that we only read about now is our catching up. */
const RECENT = 60 * DAY;

const startOf = (index: SiteIndex, version: string | null) =>
  index.recordVersions.get(version ?? '')?.source_record_id.split(':')[0] ?? '';

/** When we first read what each source says of claims. Before that it had no news for us. */
const firstReads = perIndex((index) => {
  const first = new Map<string, string>();
  for (const { source_record_version_id, observed_at } of index.data.assertions) {
    const source = startOf(index, source_record_version_id);
    const known = first.get(source);
    if (known === undefined || observed_at < known) first.set(source, observed_at);
  }
  return first;
});

const positionsOf = perIndex((index) => Map.groupBy(index.data.positions, (p) => p.statement_id));

const changesOf = perIndex((index) => Map.groupBy(index.data.changes, (c) => c.statement_id));

/** The end of the day or the year that a source names, so that an unclear date counts as late. */
const latestOf = (date: string) =>
  Date.parse(date.length === 4 ? `${date}-12-31` : date) + (date.length > 10 ? 0 : DAY);

/** Runs that were the first to use a new version of our reader for their source. */
const firstWithReader = perIndex((index) => {
  const ids = new Set<string>();
  for (const runs of index.runsBySource.values()) {
    const read = runs.filter(({ outcome }) => outcome !== 'failed' && outcome !== 'held');
    read.forEach((run, i) => {
      const before = read[i + 1];
      if (before && before.parser_version !== run.parser_version) ids.add(run.id);
    });
  }
  return ids;
});

/**
 * Whether we changed an answer, and not its source: we read the same record differently, or
 * we had missed an answer that is older than our reading.
 */
function isCorrection(index: SiteIndex, old: Position, now: Position): boolean {
  const { asserted_at, source_record_version_id: read } = now;
  if (read && read === old.source_record_version_id) return true;
  if (asserted_at) {
    if (Date.parse(now.observed_at) - latestOf(asserted_at) > RECENT) return true;
    // A paper keeps its date when we read it again.
    if (asserted_at.length >= 10) return asserted_at === old.asserted_at;
  }
  const version = index.recordVersions.get(read ?? '');
  return version !== undefined && firstWithReader(index).has(version.run_id);
}

const ANSWERED = new Set(['claimed', 'proved', 'disproved', 'solved_unspecified', 'independent']);

/** Whether a source only now notes a claim that another source already had. */
function isRepeat(index: SiteIndex, now: Position): boolean {
  if (now.value !== 'claimed') return false;
  const others = new Map<string, Position>();
  for (const p of positionsOf(index).get(now.statement_id) ?? []) {
    if (p.source_id === now.source_id || p.observed_at >= now.observed_at) continue;
    const known = others.get(p.source_id);
    if (!known || known.observed_at < p.observed_at) others.set(p.source_id, p);
  }
  return [...others.values()].some(({ value }) => ANSWERED.has(value));
}

export type News =
  | { kind: 'answer'; old: Position; now: Position }
  | { kind: 'event'; event: Assertion }
  /** `found` is missing when a later reading of the paper changed what it says. */
  | { kind: 'paper'; found: FoundPaper | undefined };

/** Whether we learned something in time to cause a change, and no earlier change showed it. */
function causes(index: SiteIndex, change: Change): (observed: string) => boolean {
  const at = Date.parse(change.at);
  const earlier = (changesOf(index).get(change.statement_id) ?? [])
    .map((other) => Date.parse(other.at))
    .filter((time) => time < at);
  const from = Math.max(at - RUN, ...earlier);
  return (observed) => Date.parse(observed) >= from && Date.parse(observed) <= at;
}

interface NewAnswer {
  old: Position;
  now: Position;
  why: 'news' | 'correction' | 'repeat';
}

/** The answers behind a change that differ from what the same source said before. */
function newAnswers(index: SiteIndex, change: Change): NewAnswer[] {
  const isNew = causes(index, change);
  const positions = (positionsOf(index).get(change.statement_id) ?? []).toSorted((a, b) =>
    a.observed_at.localeCompare(b.observed_at),
  );
  return positions.flatMap((now): NewAnswer[] => {
    if (!isNew(now.observed_at)) return [];
    const old = positions.findLast(
      (p) =>
        p.source_id === now.source_id &&
        p.said_by === now.said_by &&
        p.observed_at < now.observed_at &&
        p.value !== now.value,
    );
    if (!old) return [];
    if (isCorrection(index, old, now)) return [{ old, now, why: 'correction' }];
    return [{ old, now, why: isRepeat(index, now) ? 'repeat' : 'news' }];
  });
}

/**
 * What happened outside this site to change a headline: a source changed its answer, somebody
 * checked or disputed a claim, or a paper came out. Null for a change of our own, which
 * `ownReason` explains.
 */
export function newsBehind(index: SiteIndex, change: Change): News | null {
  const isNew = causes(index, change);
  const answers = newAnswers(index, change).filter(({ why }) => why === 'news');
  // An answer says more than a note that somebody claims one.
  const answer = answers.find(({ now }) => now.value !== 'claimed') ?? answers[0];
  if (answer) return { kind: 'answer', old: answer.old, now: answer.now };

  const claims = (index.claimLinksByStatement.get(change.statement_id) ?? []).flatMap(
    (link) => index.assertionsByClaim.get(link.claim_id) ?? [],
  );
  const events = claims.filter(({ asserted_at, observed_at, source_record_version_id }) => {
    // A year alone does not say that it was recent.
    if (!isNew(observed_at) || !asserted_at || asserted_at.length < 10) return false;
    const first = firstReads(index).get(startOf(index, source_record_version_id)) ?? observed_at;
    return (
      Date.parse(observed_at) - Date.parse(first) > DAY &&
      Date.parse(observed_at) - Date.parse(asserted_at) <= RECENT
    );
  });
  // The latest says the most: a check that follows a claim is the news.
  const event = events.toSorted((a, b) =>
    (b.asserted_at ?? '').localeCompare(a.asserted_at ?? ''),
  )[0];
  if (event) return { kind: 'event', event };

  // H15 rests on a paper that the daily search has just found.
  const now = headlineOf(index, must(index.statements, change.statement_id));
  if (now.headline_rule !== 'H15' || now.headline_text !== change.after_text) return null;
  const { problem_id } = must(index.statements, change.statement_id);
  const found = (index.papersByProblem.get(problem_id) ?? []).find(
    ({ paper, link }) =>
      paper.url === change.source_url &&
      link.says === 'settles' &&
      link.statement_ids_json.includes(change.statement_id),
  );
  return { kind: 'paper', found };
}

/** Whether something happened outside this site. */
export const isMovement = (index: SiteIndex, change: Change): boolean =>
  change.kind !== 'headline' || newsBehind(index, change) !== null;

/** Why a status changed without news. */
export type OwnReason = 'correction' | 'repeat' | 'reading';

/**
 * `correction`: we had a source's answer wrong or out of date. `repeat`: a source noted a claim
 * that another one already had. `reading`: we read a source for the first time or renamed it.
 */
export function ownReason(index: SiteIndex, change: Change): OwnReason {
  const reasons = newAnswers(index, change).map(({ why }) => why);
  if (reasons.includes('correction')) return 'correction';
  return reasons.includes('repeat') ? 'repeat' : 'reading';
}

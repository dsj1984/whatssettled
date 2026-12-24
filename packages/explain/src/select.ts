import { compareText, type Dataset, medicalProblems, parseId } from '@whatssettled/core';
import type { ExtraReading } from './extra-reading.ts';
import { isArticle, linksOf, partsOf } from './pack.ts';
import type { ExplainState } from './state.ts';
import type { CurrentVersions } from './versions.ts';

/**
 * How many problems may have an explanation: the first 26, and the 100 well-known
 * ones that the owner approved on 2026-12-24. Raise it in a pull request, once the
 * latest texts have been read and the cost of more is approved.
 */
export const MAX_EXPLAINED = 126;

export interface Candidate {
  readonly problem_id: string;
  readonly based_on: readonly string[];
  readonly reason: 'out of date' | 'featured' | 'well known' | 'disagreement' | 'prize' | 'article';
}

const REASONS = [
  'out of date',
  'featured',
  'well known',
  'disagreement',
  'prize',
  'article',
] as const;

/** What to write next, most wanted first. SPEC 4.6, stage 1. */
export function selectProblems(
  data: Dataset,
  state: ExplainState,
  versions: CurrentVersions,
  extra: ExtraReading,
  promptVersion: string,
  limit = MAX_EXPLAINED,
  /** Problem ids, best known first. */
  wellKnown: readonly string[] = [],
): Candidate[] {
  const newest = new Map<string, Dataset['explanations'][number]>();
  for (const row of data.explanations) {
    const other = newest.get(row.problem_id);
    if (row.language === 'en' && row.version > (other?.version ?? 0)) {
      newest.set(row.problem_id, row);
    }
  }
  const busy = new Set(state.items.map((item) => item.problem_id));
  const given = new Set(
    state.dropped
      .filter((entry) => entry.prompt_version === promptVersion)
      .map((entry) => keyOf(entry.problem_id, entry.based_on)),
  );
  const problemOf = new Map(data.statements.map((row) => [row.id, row.problem_id]));
  const disputed = new Set(
    data.discrepancies
      .filter((row) => row.closed_at === null)
      .map((row) => problemOf.get(row.statement_id)),
  );
  const prized = new Set(data.prizes.map((row) => problemOf.get(row.statement_id)));

  const medical = medicalProblems(data);
  const fame = new Map(wellKnown.map((id, index) => [id, index]));

  const found: (Candidate & { readonly rank: number; readonly number: number })[] = [];
  for (const problem of data.problems) {
    const written = newest.get(problem.id);
    if (problem.lifecycle !== 'active' || busy.has(problem.id)) continue;
    // Nobody with medical training reads them yet, and without that none may show.
    if (medical.has(problem.id)) continue;
    // A withdrawn text stays withdrawn until someone decides otherwise.
    if (written && written.state !== 'out_of_date') continue;
    const parts = partsOf(problem.id, data, versions);
    const basedOn = parts.map((part) => part.version.id);
    if (parts.length === 0 || given.has(keyOf(problem.id, basedOn))) continue;

    const links = [...extra.linksFor(problem.id), ...linksOf(problem.title, parts, versions)];
    const reason = written
      ? 'out of date'
      : problem.featured_rank !== null
        ? 'featured'
        : fame.has(problem.id)
          ? 'well known'
          : disputed.has(problem.id)
            ? 'disagreement'
            : prized.has(problem.id)
              ? 'prize'
              : links.some(isArticle)
                ? 'article'
                : null;
    if (reason === null) continue;
    found.push({
      problem_id: problem.id,
      based_on: basedOn,
      reason,
      rank: problem.featured_rank ?? fame.get(problem.id) ?? 0,
      number: parseId('problem', problem.id) ?? 0,
    });
  }
  found.sort(
    (a, b) =>
      REASONS.indexOf(a.reason) - REASONS.indexOf(b.reason) ||
      a.rank - b.rank ||
      a.number - b.number ||
      compareText(a.problem_id, b.problem_id),
  );

  const taken = new Set([...newest.keys(), ...busy]).size;
  let room = Math.max(0, limit - taken);
  return found
    .filter((candidate) => candidate.reason === 'out of date' || room-- > 0)
    .map(({ problem_id, based_on, reason }) => ({ problem_id, based_on, reason }));
}

function keyOf(problemId: string, basedOn: readonly string[]): string {
  return `${problemId} ${[...basedOn].sort(compareText).join(' ')}`;
}

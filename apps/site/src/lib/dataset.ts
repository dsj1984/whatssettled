import {
  answeredProblems,
  currentPositions,
  type Dataset,
  ENOUGH_CONFIDENCE,
  evaluateClaims,
  medicalProblems,
  versionNumber,
} from '@whatssettled/core';
import { isShown, type VolunteerAnswer } from '@whatssettled/core/volunteer-answers';
import { survivorOf } from './problem-paths.ts';

export interface DataInfo {
  /** When the data was last built. */
  asOf: string;
  /** True for the hand-made sample. Pages then say so and ask not to be indexed. */
  sample: boolean;
  /** What volunteers' agents agreed on, as the portal publishes it. */
  volunteers?: readonly VolunteerAnswer[];
}

function keyed<T>(rows: readonly T[], key: (row: T) => string): Map<string, T> {
  return new Map(rows.map((row) => [key(row), row]));
}

function grouped<T>(rows: readonly T[], key: (row: T) => string | null): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    if (k === null) continue;
    const group = groups.get(k);
    if (group) group.push(row);
    else groups.set(k, [row]);
  }
  return groups;
}

/** Lookups built once, so rendering thousands of pages stays linear. */
export function indexDataset(data: Dataset, info: DataInfo) {
  const statementVersions = keyed(data.statement_versions, (v) => v.id);
  const statementOfVersion = (versionId: string) => statementVersions.get(versionId)?.statement_id;
  const claimLinks = data.claim_statements.flatMap((link) => {
    const statementId = statementOfVersion(link.statement_version_id);
    return statementId ? [{ ...link, statement_id: statementId }] : [];
  });
  const problems = keyed(data.problems, (p) => p.id);
  const papers = keyed(data.papers, (p) => p.id);
  const volunteers = info.volunteers ?? [];
  const shownAnswers = volunteers.filter(isShown);
  return {
    data,
    ...info,
    volunteers,
    volunteersByProblem: grouped(shownAnswers, (answer) => answer.problem),
    hasClaims: data.claims.length > 0,
    sources: keyed(data.sources, (s) => s.id),
    fields: keyed(data.fields, (f) => f.id),
    actors: keyed(data.actors, (a) => a.id),
    problems,
    statements: keyed(data.statements, (s) => s.id),
    claims: keyed(data.claims, (c) => c.id),
    positions: keyed(data.positions, (p) => p.id),
    status: keyed(data.statement_status, (s) => s.statement_id),
    recordVersions: keyed(data.source_record_versions, (v) => v.id),
    statementVersions,
    /** Problems that the extra rules for medicine hold for. */
    medical: medicalProblems(data),
    fieldsByProblem: grouped(data.problem_fields, (f) => f.problem_id),
    aliasesByProblem: grouped(data.aliases, (a) => a.problem_id),
    statementsByProblem: grouped(
      data.statements
        .filter((s) => s.lifecycle === 'active')
        .toSorted((a, b) => a.sort - b.sort || a.id.localeCompare(b.id, 'en', { numeric: true })),
      (s) => s.problem_id,
    ),
    versionsByStatement: grouped(
      data.statement_versions.toSorted((a, b) => versionNumber(a) - versionNumber(b)),
      (v) => v.statement_id,
    ),
    claimLinksByStatement: grouped(claimLinks, (l) => l.statement_id),
    statementsByClaim: grouped(claimLinks, (l) => l.claim_id),
    actorsByClaim: grouped(data.claim_actors, (a) => a.claim_id),
    evidenceByClaim: grouped(data.evidence, (e) => e.claim_id),
    evaluated: evaluateClaims(data),
    reviewsByClaim: grouped(data.reviews, (r) => r.claim_id),
    assertionsByClaim: grouped(data.assertions, (a) => a.claim_id),
    positionsByStatement: grouped(currentPositions(data), (p) => p.statement_id),
    relationsByStatement: grouped(
      data.relations.flatMap((r) => [
        { at: r.from_statement, relation: r },
        { at: r.to_statement, relation: r },
      ]),
      (r) => r.at,
    ),
    prizesByStatement: grouped(data.prizes, (p) => p.statement_id),
    explanationsByProblem: grouped(data.explanations, (e) => e.problem_id),
    questionByProblem: new Map(
      data.questions
        .filter((q) => q.language === 'en' && q.state !== 'withdrawn')
        .map((q) => [q.problem_id, q]),
    ),
    outcomeByProblem: new Map(
      data.outcomes.filter((row) => row.state === 'ai_checked').map((row) => [row.problem_id, row]),
    ),
    sentenceByStatement: new Map(
      data.part_sentences
        .filter((row) => row.state === 'ai_checked')
        .map((row) => [row.statement_id, row]),
    ),
    /** The year it was settled, by a guess that is good enough to count in a chart. */
    guessedYearByProblem: new Map([
      ...data.guesses
        .filter((row) => row.kind === 'settled_year' && row.confidence >= ENOUGH_CONFIDENCE)
        .map((row) => [row.problem_id, row.best] as const),
      // Later, so that a year that two people's agents found counts before a guess.
      ...shownAnswers.flatMap((one) =>
        one.kind === 'year' && one.year !== null ? [[one.problem, one.year] as const] : [],
      ),
    ]),
    newsByProblem: new Map(data.news.map((row) => [row.problem_id, row])),
    answered: answeredProblems(data),
    computerCheckByProblem: new Map(
      data.computer_checks
        .filter((row) => row.state === 'ai_checked')
        .map((row) => [row.problem_id, row]),
    ),
    papersByProblem: grouped(
      data.paper_problems.map((link) => ({ link, paper: must(papers, link.paper_id) })),
      ({ link }) => link.problem_id,
    ),
    correctionsBySubject: grouped(data.corrections, (c) => c.subject_ref),
    openDiscrepanciesByStatement: grouped(
      data.discrepancies.filter((d) => d.closed_at === null),
      (d) => d.statement_id,
    ),
    mergedInto: grouped(
      data.problems.filter((p) => p.lifecycle === 'merged'),
      (p) => survivorOf(p, problems).id,
    ),
    runsBySource: grouped(
      data.runs.toSorted((a, b) => b.started_at.localeCompare(a.started_at)),
      (r) => r.source_id,
    ),
  };
}

export type SiteIndex = ReturnType<typeof indexDataset>;

/** For rows that a foreign key guarantees. A miss is a broken dataset, so stop the build. */
export function must<T>(map: ReadonlyMap<string, T>, id: string): T {
  const row = map.get(id);
  if (row === undefined) throw new Error(`The dataset refers to ${id}, which it does not contain.`);
  return row;
}

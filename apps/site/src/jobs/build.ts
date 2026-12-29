import type { Job, JobsFile, Problem } from '@whatssettled/core';
import { must, type SiteIndex } from '../lib/dataset.ts';
import { activeProblems } from '../lib/lists.ts';
import { questionOf } from '../lib/problem-page.ts';
import { seriesOf } from '../lib/series.ts';
import { settledWithoutYear } from '../lib/settled-share.ts';
import { headlineOf, isOpen, leadStatements } from '../lib/status.ts';
import { inlineToText } from '../lib/text.ts';

// Which jobs there are follows from the record, so nobody has to keep a list.

/** So many well-known questions are searched for news. The rest have none worth an hour. */
const WATCHED = 300;
/** Older news is on the pages already, or was not important. */
const NEWS_SINCE = '2025-01-01';

const CLAIMS_FROM = 'left-to-solve';
/** What this source prints when Lean accepted a proof and nobody has compared the statement. */
const UNCHECKED = 'Proof accepted · statement being verified';

type Shared = Pick<Job, 'problem' | 'title' | 'question' | 'fields'>;

function describe(index: SiteIndex, problem: Problem): Shared {
  const question = questionOf(index, problem.id);
  const fields = index.fieldsByProblem.get(problem.id) ?? [];
  return {
    problem: problem.id,
    title: inlineToText(problem.title),
    question: question && inlineToText(question),
    fields: [...new Set(fields.flatMap(({ field_id }) => field_id.split('/')[0] ?? []))],
  };
}

function claimJobs(index: SiteIndex, problem: Problem): Job[] {
  const entries = leadStatements(index, problem.id)
    .flatMap(({ id }) => index.positionsByStatement.get(id) ?? [])
    .filter((row) => row.source_id === CLAIMS_FROM && row.original_word === UNCHECKED)
    .flatMap(({ source_url }) => decodeURIComponent(source_url.split('/p/')[1] ?? ''))
    // Names from Lean belong to copied entries, whose question is the statement itself.
    .filter((entry) => /^[a-z]+-[A-Za-z0-9.-]+$/.test(entry));
  return [...new Set(entries)].map((entry) => ({
    id: `claim-${entry}`,
    kind: 'claim',
    ...describe(index, problem),
    entry,
  }));
}

function isWatched(index: SiteIndex, problem: Problem): boolean {
  return (
    questionOf(index, problem.id) !== null &&
    seriesOf(index, problem) === 0 &&
    leadStatements(index, problem.id).some((part) => isOpen(headlineOf(index, part).headline_rule))
  );
}

export function jobsFile(index: SiteIndex): JobsFile {
  // No agent works on health, genes or the brain, as nothing of ours by AI shows there.
  const isAllowed = ({ id }: Problem) => !index.medical.has(id);
  const problems = activeProblems(index).filter(isAllowed);
  const month = index.asOf.slice(0, 7);
  const jobs: Job[] = [
    ...problems.flatMap((problem) => claimJobs(index, problem)),
    ...settledWithoutYear(index)
      .filter(isAllowed)
      .map(
        (problem): Job => ({
          id: `year-${problem.id}`,
          kind: 'year',
          ...describe(index, problem),
        }),
      ),
    // A new job each month, because there can be news again.
    ...problems
      .filter((problem) => isWatched(index, problem))
      .slice(0, WATCHED)
      .map(
        (problem): Job => ({
          id: `news-${problem.id}-${month}`,
          kind: 'news',
          ...describe(index, problem),
          since: index.newsByProblem.get(problem.id)?.dated.slice(0, 10) ?? NEWS_SINCE,
        }),
      ),
  ];
  const fields = [...new Set(jobs.flatMap((job) => job.fields))].sort();
  return {
    data_as_of: index.asOf,
    license: 'CC BY 4.0',
    fields: Object.fromEntries(fields.map((id) => [id, must(index.fields, id).name])),
    jobs,
  };
}

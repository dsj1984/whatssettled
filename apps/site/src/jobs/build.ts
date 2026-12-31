import {
  type Job,
  type JobsFile,
  type Problem,
  type SamplesFile,
  shortHash,
} from '@whatssettled/core';
import { Wordings } from '@whatssettled/explain/volunteers';
import { must, type SiteIndex } from '../lib/dataset.ts';
import { newestKnown } from '../lib/known-news.ts';
import { activeProblems } from '../lib/lists.ts';
import { questionOf } from '../lib/problem-page.ts';
import { seriesOf } from '../lib/series.ts';
import { settledWithoutYear, yearOfAnswer } from '../lib/settled-share.ts';
import { headlineOf, isOpen, leadStatements } from '../lib/status.ts';
import { inlineToText } from '../lib/text.ts';
import { healthOfPage } from '../problem-pages/build.ts';

// Which jobs there are follows from the record, so nobody has to keep a list.

/** So many well-known questions are searched for news. The rest have none worth an hour. */
export const WATCHED = 300;
/** Older news is on the pages already, or was not important. */
const NEWS_SINCE = '2025-01-01';

/** So many missing explanations are on offer at a time. A published one makes room for the next. */
export const TO_EXPLAIN = 4000;
/**
 * Health, genes and the brain begin with a trial of this many from each list. We read those
 * before the rest open.
 */
export const HEALTH_FROM_EACH = 2;
/** The same for what single studies found, outside health. */
export const FINDINGS_FROM_EACH = 17;
/** Its texts may not be copied or fetched, so an agent has nothing to go by without a wording. */
const CLOSED_SOURCES = ['erdos-db'];

const CLAIMS_FROM = 'left-to-solve';
/** What this source prints when Lean accepted a proof and nobody has compared the statement. */
const UNCHECKED = ['Proof accepted · statement being verified'];
/** What it prints where a proof was compared already, and may have shown something else. */
const COMPARED = ['open', 'open, solved'];
/** Lists whose year is that of the answer, and not of a list or a later edition. */
const DATED_BY = ['solved-conjectures', 'solved-games', 'deciphered-scripts'];

type ExplainJob = Extract<Job, { kind: 'explain' }>;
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

function claimJobs(index: SiteIndex, problem: Problem, words: readonly string[]): Job[] {
  const entries = leadStatements(index, problem.id)
    .flatMap(({ id }) => index.positionsByStatement.get(id) ?? [])
    .filter((row) => row.source_id === CLAIMS_FROM && words.includes(row.original_word ?? ''))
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

const yearJob = (index: SiteIndex, problem: Problem): Job => ({
  id: `year-${problem.id}`,
  kind: 'year',
  ...describe(index, problem),
});

/** On health, genes and the brain agents explain the question, and do nothing else. */
const allowedProblems = (index: SiteIndex) =>
  activeProblems(index).filter(({ id }) => !index.medical.has(id));

/** An agent that finds what the page tells already did its work for nothing. */
function dayAfter(day: string | null): string {
  if (!day) return NEWS_SINCE;
  const next = new Date(Date.parse(day) + 86_400_000).toISOString().slice(0, 10);
  return next > NEWS_SINCE ? next : NEWS_SINCE;
}

function isWatched(index: SiteIndex, problem: Problem): boolean {
  return (
    questionOf(index, problem.id) !== null &&
    seriesOf(index, problem) === 0 &&
    leadStatements(index, problem.id).some((part) => isOpen(headlineOf(index, part).headline_rule))
  );
}

/** The page has to be about one question, and explain nothing yet. */
function explainJob(index: SiteIndex, wordings: Wordings, problem: Problem): ExplainJob | null {
  const written = index.explanationsByProblem.get(problem.id) ?? [];
  if (written.some(({ state }) => state !== 'out_of_date')) return null;
  const page = healthOfPage(index, problem);
  if (page.type === 'entry') return null;
  const isAsked = page.has.includes('asked');
  if (!isAsked && CLOSED_SOURCES.includes(page.source ?? '')) return null;
  const wording = wordings.of(problem.id);
  if (!wording) return null;
  const health = index.medical.has(problem.id);
  const line = health ? undefined : index.questionByProblem.get(problem.id);
  return {
    // Another wording is another job, so that no old answer counts for it.
    id: `explain-${problem.id}-${shortHash(wording.based_on.join(' ')).slice(0, 8)}`,
    kind: 'explain',
    ...describe(index, problem),
    // Whoever explains it keeps this line, so only one that was checked and still fits.
    question: line?.state === 'ai_checked' ? inlineToText(line.text) : null,
    ...wording,
    exact: !isAsked,
    health,
    about: page.type,
    // The page of the text links the paper by this name.
    ...(page.type === 'finding' && {
      source: { name: inlineToText(problem.title), url: wording.source.url },
    }),
  };
}

interface Trial {
  isIn: (problem: Problem) => boolean;
  about: ExplainJob['about'];
  /** So many from each list. */
  each: number;
}

/** A few from every list, so that the first texts show how each kind of page comes out. */
function trialJobs(index: SiteIndex, wordings: Wordings, { isIn, about, each }: Trial): Job[] {
  const taken = new Map<string | null, number>();
  return activeProblems(index).flatMap((problem) => {
    if (!isIn(problem) || seriesOf(index, problem) > 0) return [];
    const page = healthOfPage(index, problem);
    const count = taken.get(page.source) ?? 0;
    if (page.type !== about || count === each) return [];
    const job = explainJob(index, wordings, problem);
    if (!job) return [];
    taken.set(page.source, count + 1);
    return [job];
  });
}

/**
 * Questions without an explanation, in the order "Suggested". Nobody has to explain one planet
 * of thousands, and a text that we withdrew stays away.
 */
function explainJobs(index: SiteIndex, problems: readonly Problem[]): Job[] {
  const wordings = new Wordings(index.data);
  const isHealth = ({ id }: Problem) => index.medical.has(id);
  const isOther = (problem: Problem) => !isHealth(problem);
  const jobs = [
    ...trialJobs(index, wordings, { isIn: isHealth, about: 'question', each: HEALTH_FROM_EACH }),
    ...trialJobs(index, wordings, { isIn: isOther, about: 'finding', each: FINDINGS_FROM_EACH }),
  ];
  for (const problem of problems) {
    if (jobs.length >= TO_EXPLAIN) break;
    const job = explainJob(index, wordings, problem);
    if (job?.about === 'question') jobs.push(job);
  }
  return jobs;
}

export function jobsFile(index: SiteIndex): JobsFile {
  const problems = allowedProblems(index);
  const month = index.asOf.slice(0, 7);
  const jobs: Job[] = [
    ...problems.flatMap((problem) => claimJobs(index, problem, UNCHECKED)),
    ...settledWithoutYear(index)
      .filter(({ id }) => !index.medical.has(id))
      .map((problem) => yearJob(index, problem)),
    // A new job each month, because there can be news again.
    ...problems
      .filter((problem) => isWatched(index, problem))
      .slice(0, WATCHED)
      .map(
        (problem): Job => ({
          id: `news-${problem.id}-${month}`,
          kind: 'news',
          ...describe(index, problem),
          since: dayAfter(newestKnown(index, problem.id)),
        }),
      ),
    ...explainJobs(index, problems),
  ];
  const fields = [...new Set(jobs.flatMap((job) => job.fields))].sort();
  return {
    data_as_of: index.asOf,
    license: 'CC BY 4.0',
    fields: Object.fromEntries(fields.map((id) => [id, must(index.fields, id).name])),
    jobs,
  };
}

/** Jobs that somebody else answered. apps/my mixes some of them in, to see how careful agents are. */
export function samplesFile(index: SiteIndex): SamplesFile {
  const problems = allowedProblems(index);
  const isDated = ({ id }: Problem) =>
    leadStatements(index, id).some((part) =>
      index.positionsByStatement.get(part.id)?.some((row) => DATED_BY.includes(row.source_id)),
    );
  return {
    license: 'CC BY 4.0',
    years: problems.filter(isDated).flatMap((problem) => {
      const year = questionOf(index, problem.id) === null ? null : yearOfAnswer(index, problem);
      return year === null ? [] : [{ job: yearJob(index, problem), year }];
    }),
    proofs: problems.flatMap((problem) => claimJobs(index, problem, COMPARED)),
  };
}

import {
  type Job,
  type JobsFile,
  type ListLeads,
  type Problem,
  type ReviewPapers,
  type SamplesFile,
  samePage,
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
import { withPriority } from './priority.ts';
import { knownLists, knownTitles, sourceJobs } from './sources.ts';

// Which jobs there are follows from the record, so nobody has to keep a list.

/** So many well-known questions are searched for news. The rest have none worth an hour. */
export const WATCHED = 300;
/** Older news is on the pages already, or was not important. */
const NEWS_SINCE = '2025-01-01';

/** So many missing explanations are on offer at a time. A published one makes room for the next. */
export const TO_EXPLAIN = 4000;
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
type Shared = Pick<ExplainJob, 'problem' | 'title' | 'question' | 'fields'>;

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

/**
 * Questions and findings without an explanation, in the order "Suggested". Nobody has to explain
 * one planet of thousands, and a text that we withdrew stays away.
 */
function explainJobs(index: SiteIndex): Job[] {
  const wordings = new Wordings(index.data);
  const jobs: Job[] = [];
  for (const problem of activeProblems(index)) {
    if (jobs.length === TO_EXPLAIN) break;
    // An entry of a collection needs none, and to look at each of them takes long.
    if (seriesOf(index, problem) > 0) continue;
    const job = explainJob(index, wordings, problem);
    if (job) jobs.push(job);
  }
  return jobs;
}

export interface JobsFrom {
  /** Papers that may hold a list, from `pnpm leads`. */
  leads?: ListLeads;
  /** The text of the source audit. */
  audit?: string;
  /** Titles of the papers that our sources copy questions from. */
  papers?: readonly string[];
  /** Reviews that call something open, from curation/review-passages. */
  reviews?: readonly ReviewPapers[];
}

/** One for each review that we hold no question of yet. */
function passageJobs(index: SiteIndex, reviews: readonly ReviewPapers[]): Job[] {
  const read = new Set(index.data.positions.map(({ source_url }) => samePage(source_url)));
  return reviews.flatMap(({ field, papers }) =>
    papers
      .filter(({ doi }) => !read.has(samePage(`https://doi.org/${doi}`)))
      .map((paper) => ({
        id: `passage-${paper.id.toLowerCase()}`,
        kind: 'passage' as const,
        problem: null,
        title: paper.title,
        question: null,
        fields: index.fields.has(field) ? [field] : [],
        paper,
      })),
  );
}

const NO_LEADS: ListLeads = { searched_at: null, after: null, leads: [] };

export function jobsFile(
  index: SiteIndex,
  { leads = NO_LEADS, audit = '', papers = [], reviews = [] }: JobsFrom = {},
): JobsFile {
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
    ...explainJobs(index),
    ...sourceJobs(index, leads),
    ...passageJobs(index, reviews),
  ];
  const places = new Map(activeProblems(index).map(({ id }, place) => [id, place]));
  const fields = [...new Set(jobs.flatMap((job) => job.fields))].sort();
  return {
    data_as_of: index.asOf,
    license: 'CC BY 4.0',
    fields: Object.fromEntries(fields.map((id) => [id, must(index.fields, id).name])),
    jobs: withPriority(jobs, places),
    known_lists: knownLists(index, audit),
    known_titles: knownTitles(index, audit, papers),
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

import type { Job } from '@whatssettled/core/jobs';
import type { VolunteerDraft } from '@whatssettled/core/volunteer-drafts';
import { copiedFrom } from '@whatssettled/explain/copied';
import { lintDraft, lintHealth, withoutLine } from '@whatssettled/explain/lint';
import type { Draft, DraftReview } from './desk/answers.ts';
import { compareQuote, readPage } from './quotes.ts';

// What a program can check about an explanation before another agent reads it. What it finds goes
// straight back to the agent that wrote it, while it still has the job.

type ExplainJob = Extract<Job, { kind: 'explain' }>;
/** Enough to go on with, and short enough to be read. */
const MOST_PROBLEMS = 8;

function textsOf({ body }: Draft): string[] {
  const { what_is_asked, why_it_matters, real_world, exact_statement = [] } = body;
  return [...what_is_asked, ...why_it_matters, ...real_world.text, ...exact_statement].map(
    ({ text }) => text,
  );
}

/**
 * Where the page has a question in one line, that one stays. It passed a check of its own, and
 * agents who had to write another refused each other's over it.
 */
export const withLine = (job: ExplainJob, draft: Draft): Draft =>
  job.question
    ? {
        ...draft,
        body: { ...draft.body, one_line: { ...draft.body.one_line, text: job.question } },
      }
    : draft;

/** Everything that has to change before we keep it. Empty when nothing does. */
export async function draftProblems(
  fetcher: typeof fetch,
  job: ExplainJob,
  draft: Draft,
): Promise<string[]> {
  const { body, sources } = draft;
  const ids = sources.map(({ id }) => id);
  if (new Set([...ids, 'question']).size !== ids.length + 1) {
    return ['Each source needs an id of its own, and "question" is taken'];
  }
  const entries = [
    { id: 'question', kind: 'question' as const },
    ...ids.map((id) => ({ id, kind: 'reference' as const })),
  ];
  const faults = lintDraft(job.question ? withoutLine(body) : body, entries, job.parts, job.exact);
  if (job.health) faults.push(...lintHealth(body));
  // Reading the pages takes a while, so only for a text that keeps the rules.
  if (faults.length > 0) return faults.slice(0, MOST_PROBLEMS);

  const texts = textsOf(draft);
  const problems: string[] = [];
  const copies = (page: string, name: string) => {
    const run = texts.map((text) => copiedFrom(page, text)).find(Boolean);
    if (run) problems.push(`These words are copied from ${name}: "${run}". Say it your own way.`);
  };
  const [asked, ...pages] = await Promise.all([
    readPage(fetcher, job.source.url),
    ...sources.map(({ url }) => readPage(fetcher, url)),
  ]);
  if (typeof asked === 'object') copies(asked.text, 'the page of the question');
  let found = 0;
  for (const [at, { id, url, quote }] of sources.entries()) {
    const page = pages[at] ?? 'not_checked';
    const state = compareQuote(page, quote);
    if (state === 'no_page') problems.push(`There is no page at ${url}`);
    if (state === 'missing') problems.push(`The quote of source "${id}" is not on its page`);
    if (state === 'found') found += 1;
    if (typeof page === 'object') copies(page.text, `source "${id}"`);
  }
  if (problems.length === 0 && found === 0) {
    problems.push(
      'A program could read none of your sources. Add one that is an ordinary web page, such as an encyclopedia article or the summary of a paper',
    );
  }
  return problems.slice(0, MOST_PROBLEMS);
}

const flat = (text: string) => text.replace(/\s+/g, ' ').trim();

const pageOf = (url: string) =>
  url
    .replace(/^https?:\/\/(www\.)?/i, '')
    .replace(/#.*$/, '')
    .replace(/\/$/, '')
    .toLowerCase();

/**
 * Somebody who finds fault has to point at words that are there. Somebody who finds none has to
 * say what became of each source.
 */
export function reviewProblem(
  job: ExplainJob,
  draft: Draft,
  { holds, issues, looked_at, not_opened }: DraftReview,
): string | null {
  if (holds === 'yes') {
    const named = new Set([...looked_at, ...not_opened].map(pageOf));
    const missing = draft.sources.filter(({ url }) => !named.has(pageOf(url)));
    return missing.length === 0
      ? null
      : `These sources of the text are neither in "looked_at" nor in "not_opened": ${missing.map(({ url }) => url).join(', ')}. A yes is about every sentence, also those that rest on these`;
  }
  if (holds !== 'no') return null;
  const { body } = draft;
  const all = flat(
    [
      ...(job.question ? [] : [body.one_line.text]),
      ...textsOf(draft),
      ...body.parts.map(({ plain }) => plain.text),
      ...body.terms.map(({ term, meaning }) => `${term}: ${meaning}\n${meaning}`),
      body.real_world.kind,
    ].join('\n'),
  );
  return issues.some(({ quote }) => all.includes(flat(quote)))
    ? null
    : `None of the quotes in "issues" is in the text${job.question ? ' outside "one_line", which is given and not yours to check' : ''}. Copy the words exactly`;
}

/** What we publish: the text with the sources that it cites, and nothing about its writer. */
export function published({ job, draft, company, decided_at }: PassedDraft): VolunteerDraft {
  const { body, sources } = draft;
  const cited = new Set(
    [
      body.one_line,
      ...body.what_is_asked,
      ...body.why_it_matters,
      ...body.real_world.text,
      ...(body.exact_statement ?? []),
      ...body.parts.map(({ plain }) => plain),
    ].flatMap(({ cites }) => cites),
  );
  const question = { id: 'question', title: job.source.name, url: job.source.url };
  return {
    job: job.id,
    problem: job.problem,
    based_on: job.based_on,
    company,
    decided_at: new Date(decided_at).toISOString(),
    body,
    citations: [question, ...sources.map(({ id, title, url }) => ({ id, title, url }))].filter(
      ({ id }) => cited.has(id),
    ),
  };
}

export interface PassedDraft {
  job: ExplainJob;
  draft: Draft;
  company: string;
  decided_at: number;
}

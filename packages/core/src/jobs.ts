import { z } from 'zod';
import { ID_PATTERNS } from './ids.ts';

// The small jobs that volunteers' agents can do. The site's build picks them from the record
// and publishes them at /data/jobs.json. apps/my reads that file and hands them out.

export const JOB_KINDS = ['claim', 'year', 'news', 'explain', 'source', 'passage'] as const;
export type JobKind = (typeof JOB_KINDS)[number];

/** Work of priority 1 goes first. A job that names none stands at `USUAL_PRIORITY`. */
export const LAST_PRIORITY = 4;
export const USUAL_PRIORITY = 3;

const about = {
  id: z.string().regex(/^(?:claim|year|news|explain|source|passage)-[A-Za-z0-9.-]{1,120}$/),
  title: z.string().min(1),
  /** The question in one plain line, where we have one. */
  question: z.string().min(1).nullable(),
  /** Whole fields, such as `mathematics`. */
  fields: z.array(z.string().min(1)),
  priority: z.int().min(1).max(LAST_PRIORITY).optional(),
};
const shared = { ...about, problem: z.string().regex(ID_PATTERNS.problem) };

const pageSchema = z.strictObject({
  name: z.string().min(1),
  url: z.url({ protocol: /^https?$/ }),
});

/** A review article that calls something open, and the places where it does. All of it is CC BY. */
export const reviewPaperSchema = z.strictObject({
  /** Its number at PubMed Central. */
  id: z.string().regex(/^PMC\d+$/),
  doi: z.string().startsWith('10.'),
  title: z.string().min(1),
  authors: z.string().min(1),
  published: z.iso.date(),
  license: z.string().regex(/^CC-BY-\d\.\d$/),
  summary: z.string().min(1),
  passages: z.array(z.string().min(1)).min(1).max(5),
});
export type ReviewPaper = z.infer<typeof reviewPaperSchema>;

/** One file for each field, in curation/review-passages. `pnpm passages` writes it. */
export const reviewPapersSchema = z.strictObject({
  /** A whole field of ours, such as `psychology`. */
  field: z.string().min(1),
  papers: z.array(reviewPaperSchema),
});
export type ReviewPapers = z.infer<typeof reviewPapersSchema>;

/** Words that call something open. Where none of them stands, a quote proves nothing. */
export const CALLS_OPEN =
  /\b(?:open (?:\w+ ){0,2}questions?|(?:outstanding|unanswered|unresolved) (?:\w+ )?(?:questions?|issues?|problems?)|(?:remains?|is|are|still) (?:(?:an|largely|still|to be|yet|relatively|currently|poorly|somewhat|as yet) )*(?:open|unclear|unknown|unresolved|uncertain|unanswered|unexplored|debated|elusive|determined|established)|not (?:yet |been |fully |well |currently )*(?:known|understood|clear)|little is known|question remains|leav(?:es|ing) (?:open|unclear))\b/i;

export const jobSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    ...shared,
    kind: z.literal('claim'),
    /** The entry of Left to Solve. Its texts belong to their authors, so only its ID is here. */
    entry: z.string().regex(/^[A-Za-z0-9.-]+$/),
  }),
  z.strictObject({ ...shared, kind: z.literal('year') }),
  z.strictObject({
    ...shared,
    kind: z.literal('news'),
    /** The first day that counts. */
    since: z.iso.date(),
  }),
  z.strictObject({
    ...shared,
    kind: z.literal('explain'),
    /** The wordings that the text will explain. When one changes, it is another job. */
    based_on: z.array(z.string().regex(ID_PATTERNS.statementVersion)).min(1),
    /** Where the question comes from. */
    source: z.strictObject({ name: z.string().min(1), url: z.url({ protocol: /^https?$/ }) }),
    /** The question as its source words it, or its name where we may not copy the wording. */
    wording: z.string().min(1),
    /** Parts that need a sentence of their own, by statement ID. */
    parts: z.array(z.string().regex(ID_PATTERNS.statement)),
    /** Whether the page has no exact question yet, so that the text must state it too. */
    exact: z.boolean(),
    /** Whether it is about health, genes or the brain, where stricter rules hold for the text. */
    health: z.boolean().default(false),
    /** A finding is what one paper reported, and the text explains that study. */
    about: z.enum(['question', 'finding']).default('question'),
  }),
  /** Looks for a list of questions that could become a source, so it has no page of ours. */
  z.strictObject({
    ...about,
    kind: z.literal('source'),
    problem: z.null(),
    /**
     * `search`: look for a list on this subject. `links`: follow what a source of ours links
     * and cites. `judge`: see whether a paper that our papers lead to holds a list.
     */
    way: z.enum(['search', 'links', 'judge']),
    /** What the list should hold. */
    holds: z.enum(['open', 'settled', 'any']),
    /** The subject, or the kind of list, in words. */
    subject: z.string().min(1),
    /** Where to start: our source, or the paper. */
    page: pageSchema.nullable(),
    /** Sources on this subject that we read already. */
    known: z.array(pageSchema).max(20),
  }),
  /** Reads what a review calls open, and words the one question that is worth a page. */
  z.strictObject({
    ...about,
    kind: z.literal('passage'),
    problem: z.null(),
    paper: reviewPaperSchema,
  }),
]);
export type Job = z.infer<typeof jobSchema>;

export const jobsFileSchema = z.strictObject({
  data_as_of: z.iso.datetime(),
  license: z.string(),
  /** The names of the fields that the jobs use, by ID. */
  fields: z.record(z.string(), z.string()),
  /** The most useful of each kind first. */
  jobs: z.array(jobSchema),
  /** Pages and papers that we read already or left out for a reason, as `samePage` writes them. */
  known_lists: z.array(z.string()).default([]),
  /** What such lists are called, as `plainWords` writes it, to know one at another address. */
  known_titles: z.array(z.string()).default([]),
});
export type JobsFile = z.infer<typeof jobsFileSchema>;

/**
 * For apps/my, which is published apart from the site. A kind of job that it does not know yet is
 * left out, so that the others still arrive.
 */
export function readJobsFile(
  value: unknown,
): Pick<JobsFile, 'fields' | 'jobs' | 'known_lists' | 'known_titles'> & { skipped: number } {
  const { fields, known_lists, known_titles, jobs } = z
    .object({ ...jobsFileSchema.shape, jobs: z.array(z.unknown()) })
    .parse(value);
  const read = jobs.flatMap((job) => jobSchema.safeParse(job).data ?? []);
  return { fields, known_lists, known_titles, jobs: read, skipped: jobs.length - read.length };
}

/**
 * Jobs with an answer that somebody else gave. apps/my picks some of them by chance and mixes them
 * in, to see how careful an agent is. Which ones it picked is told to nobody.
 */
export const samplesFileSchema = z.strictObject({
  license: z.string(),
  years: z.array(z.strictObject({ job: jobSchema, year: z.int() })),
  /** Proofs that Left to Solve may have compared with their question. It says how that came out. */
  proofs: z.array(jobSchema),
});
export type SamplesFile = z.infer<typeof samplesFileSchema>;

/** One spelling for the addresses of a page, and for a paper its DOI wherever it is. */
export function samePage(address: string): string {
  const { hostname, pathname, search } = new URL(address);
  const preprint = /^\/(?:abs|pdf|html)\/(.+?)(?:v\d+)?(?:\.pdf)?\/?$/.exec(pathname)?.[1];
  if (preprint && /(?:^|\.)arxiv\.org$/.test(hostname)) {
    return `10.48550/arxiv.${preprint.toLowerCase()}`;
  }
  const copy = /\/articles\/(pmc\d+)/i.exec(pathname)?.[1];
  if (copy && /(?:^|\.)ncbi\.nlm\.nih\.gov$/.test(hostname)) {
    return `pmc.ncbi.nlm.nih.gov/articles/${copy.toLowerCase()}`;
  }
  const doi = /10\.\d{4,9}\/[^\s?#]+/.exec(decoded(pathname))?.[0];
  if (doi) return doi.toLowerCase().replace(/\/(?:full|abstract|pdf|epdf|html)?$/, '');
  return `${hostname.replace(/^www\./, '')}${pathname.replace(/\/$/, '')}${search}`.toLowerCase();
}

/** A page that we know, or one of a website that we know as a whole, listed as `host/*`. */
export function isKnownPage(known: ReadonlySet<string>, address: string): boolean {
  const page = samePage(address);
  return known.has(page) || known.has(`${page.split(/[/?]/)[0]}/*`);
}

export const plainWords = (title: string): string =>
  title
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Shorter names, such as "Open problems in physics", fit too many lists. */
const WORDS_OF_A_TITLE = 5;

/** Whether one title holds all words of the other in a row. */
export function isSameTitle(one: string, other: string): boolean {
  const [short, long] = [plainWords(one), plainWords(other)].sort((a, b) => a.length - b.length);
  if (!short || !long || short.split(' ').length < WORDS_OF_A_TITLE) return false;
  return ` ${long} `.includes(` ${short} `);
}

function decoded(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

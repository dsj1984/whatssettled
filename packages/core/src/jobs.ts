import { z } from 'zod';
import { ID_PATTERNS } from './ids.ts';

// The small jobs that volunteers' agents can do. The site's build picks them from the record
// and publishes them at /data/jobs.json. apps/my reads that file and hands them out.

export const JOB_KINDS = ['claim', 'year', 'news', 'explain'] as const;
export type JobKind = (typeof JOB_KINDS)[number];

/** Work of priority 1 goes first. A job that names none stands at `USUAL_PRIORITY`. */
export const LAST_PRIORITY = 4;
export const USUAL_PRIORITY = 3;

const shared = {
  id: z.string().regex(/^(?:claim|year|news|explain)-[A-Za-z0-9.-]{1,120}$/),
  problem: z.string().regex(ID_PATTERNS.problem),
  title: z.string().min(1),
  /** The question in one plain line, where we have one. */
  question: z.string().min(1).nullable(),
  /** Whole fields, such as `mathematics`. */
  fields: z.array(z.string().min(1)),
  priority: z.int().min(1).max(LAST_PRIORITY).optional(),
};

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
]);
export type Job = z.infer<typeof jobSchema>;

export const jobsFileSchema = z.strictObject({
  data_as_of: z.iso.datetime(),
  license: z.string(),
  /** The names of the fields that the jobs use, by ID. */
  fields: z.record(z.string(), z.string()),
  /** The most useful of each kind first. */
  jobs: z.array(jobSchema),
});
export type JobsFile = z.infer<typeof jobsFileSchema>;

/**
 * For apps/my, which is published apart from the site. A kind of job that it does not know yet is
 * left out, so that the others still arrive.
 */
export function readJobsFile(
  value: unknown,
): Pick<JobsFile, 'fields' | 'jobs'> & { skipped: number } {
  const { fields, jobs } = z
    .object({ fields: jobsFileSchema.shape.fields, jobs: z.array(z.unknown()) })
    .parse(value);
  const read = jobs.flatMap((job) => jobSchema.safeParse(job).data ?? []);
  return { fields, jobs: read, skipped: jobs.length - read.length };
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

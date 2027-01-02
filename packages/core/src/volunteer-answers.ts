import { z } from 'zod';
import { ID_PATTERNS } from './ids.ts';

// What volunteers' agents agreed on in the small jobs. apps/my publishes it at /results.json, and
// the site's build puts what holds on the pages. It never changes a status. See ADR 0018.

const shared = {
  job: z.string().min(1),
  problem: z.string().regex(ID_PATTERNS.problem),
  answers: z.int().min(0),
  decided_at: z.iso.datetime(),
};
const sourceUrl = z.url({ protocol: /^https?$/ });

export const volunteerAnswerSchema = z.discriminatedUnion('kind', [
  z.object({
    ...shared,
    kind: z.literal('claim'),
    verdict: z.enum(['full', 'part', 'no']),
    /** 1 when two AIs of one person agreed. */
    people: z.int().min(1).optional(),
  }),
  z.object({
    ...shared,
    kind: z.literal('year'),
    /** Null when the answer grew over many years. */
    year: z.int().nullable(),
    year_published: z.int().nullable(),
    source_url: sourceUrl.nullable(),
    /** A program found the quoted words, with the year in them, on that page. */
    is_quote_found: z.boolean(),
  }),
  z.object({
    ...shared,
    kind: z.literal('news'),
    found: z.boolean(),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}(?:-\d{2})?$/)
      .optional(),
    source_url: sourceUrl.optional(),
    is_quote_found: z.boolean().optional(),
  }),
]);
export type VolunteerAnswer = z.infer<typeof volunteerAnswerSchema>;

export const volunteerAnswersFileSchema = z.object({
  license: z.string(),
  results: z.array(volunteerAnswerSchema),
});
export type VolunteerAnswersFile = z.infer<typeof volunteerAnswersFileSchema>;

/** Jobs whose agreed answer turned out to be wrong. They stay off the pages. */
export const WITHDRAWN: ReadonlySet<string> = new Set<string>([]);

/**
 * Comparisons of proofs that two AIs of one person agreed on stay off the pages until we have read
 * a sample of the first 50, because a wrong one does the most harm.
 */
const SHOWS_PROOFS_OF_ONE = false;

/** Whether an agreed answer may stand on a page: it says something, and its source bears it out. */
export function isShown(answer: VolunteerAnswer): boolean {
  if (WITHDRAWN.has(answer.job)) return false;
  if (answer.kind === 'claim') return answer.people !== 1 || SHOWS_PROOFS_OF_ONE;
  if (!answer.source_url || !answer.is_quote_found) return false;
  return answer.kind === 'year' ? answer.year !== null : answer.found && Boolean(answer.date);
}

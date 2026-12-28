import { z } from 'zod';

// What the model fills in. The API enforces the shape and not the lengths, so
// `lint.ts` checks the rest. `explanationBody` in core is the stored form.

const cited = z.strictObject({ text: z.string(), cites: z.array(z.string()) });

export const draftSchema = z.strictObject({
  one_line: cited,
  what_is_asked: z.array(cited),
  why_it_matters: z.array(cited),
  real_world: z.strictObject({
    kind: z.enum(['direct', 'indirect', 'none_known']),
    text: z.array(cited),
  }),
  parts: z.array(z.strictObject({ statement_id: z.string(), plain: cited })),
  terms: z.array(z.strictObject({ term: z.string(), meaning: z.string() })),
});

/** For a question whose own wording no license lets us show. */
export const posedDraftSchema = draftSchema.extend({ exact_statement: z.array(cited) });

export const anyDraftSchema = draftSchema.extend({
  exact_statement: posedDraftSchema.shape.exact_statement.optional(),
});
export type Draft = z.infer<typeof anyDraftSchema>;

export const ISSUE_TYPES = [
  'wrong_statement',
  'unsupported_fact',
  'overclaim',
  'status_leak',
  'invented_application',
  'unclear_question',
  'reading_level',
] as const;

export const checkSchema = z.strictObject({
  issues: z.array(
    z.strictObject({ type: z.enum(ISSUE_TYPES), quote: z.string(), reason: z.string() }),
  ),
});
export type CheckIssue = z.infer<typeof checkSchema>['issues'][number];

/** Reading level is measured in code, so the checker's opinion of it is only a note. */
export function isBlocking(issue: CheckIssue): boolean {
  return issue.type !== 'reading_level';
}

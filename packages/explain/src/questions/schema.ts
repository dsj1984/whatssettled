import { z } from 'zod';

/** An empty question means that the wording does not say enough to ask one. */
export const questionDraftSchema = z.strictObject({ question: z.string() });

export const QUESTION_ISSUES = [
  'wrong_statement',
  'reversed',
  'status_leak',
  'unclear_question',
] as const;

/** Every issue blocks publication. */
export const questionCheckSchema = z.strictObject({
  issues: z.array(z.strictObject({ type: z.enum(QUESTION_ISSUES), reason: z.string() })),
});

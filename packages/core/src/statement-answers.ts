import { z } from 'zod';

/** What an answer amounts to. It decides the sign beside it, and never the words. */
export const ANSWER_KINDS = ['yes', 'partly', 'no', 'unknown'] as const;

/** One of several questions that the page of a disease answers, such as "Is the cause known?". */
export const statementAnswer = z.strictObject({
  question: z.string().trim().min(1).endsWith('?'),
  kind: z.enum(ANSWER_KINDS),
  /** The answer in our words, such as "In most cases". */
  answer: z.string().trim().min(1),
  /** What the source writes, word for word. */
  quote: z.string().trim().min(1).optional(),
  source: z.string().trim().min(1),
  url: z.httpUrl(),
});
export type StatementAnswer = z.infer<typeof statementAnswer>;

/** Kept as `answers` in the context of a wording, and printed as a list on the page. */
export function answersOf(context: Readonly<Record<string, unknown>>): StatementAnswer[] {
  return z.array(statementAnswer).parse(context.answers ?? []);
}

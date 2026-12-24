import { z } from 'zod';

/** A detail about the thing on a page, such as its size, in the words of the source. */
export const statementFact = z.strictObject({
  name: z.string().trim().min(1),
  value: z.string().trim().min(1),
  /** Where a reader can check it, such as a paper that the source cites. */
  url: z.url({ protocol: /^https?$/ }).optional(),
});
export type StatementFact = z.infer<typeof statementFact>;

/** Kept as `facts` in the context of a wording, and printed as a table on the page. */
export function factsOf(context: Readonly<Record<string, unknown>>): StatementFact[] {
  return z.array(statementFact).parse(context.facts ?? []);
}

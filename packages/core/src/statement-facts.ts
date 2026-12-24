import { z } from 'zod';

/** A detail about the thing on a page, such as its size, in the words of the source. */
export const statementFact = z.strictObject({
  name: z.string().trim().min(1),
  value: z.string().trim().min(1),
  /** Where a reader can check it, such as a paper that the source cites. */
  url: z.url({ protocol: /^https?$/ }).optional(),
});
export type StatementFact = z.infer<typeof statementFact>;

/**
 * A list often gives a name and a verdict, and no sentence. An adapter that words the
 * statement itself sets `our_words`, so that the page does not credit the source with it.
 */
export function isOurWording(context: Readonly<Record<string, unknown>>): boolean {
  return context.our_words === true;
}

/** Kept as `facts` in the context of a wording, and printed as a table on the page. */
export function factsOf(context: Readonly<Record<string, unknown>>): StatementFact[] {
  return z.array(statementFact).parse(context.facts ?? []);
}

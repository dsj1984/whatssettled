import { z } from 'zod';

/** What an exact statement says, as the people who made it wrote it for a reader. */
export const statementWords = z.strictObject({
  text: z.string().trim().min(1),
  license_spdx: z.string().min(1),
});
export type StatementWords = z.infer<typeof statementWords>;

/** Kept as `in_words` in the context of a formal statement, and printed above its code. */
export function wordsBeside(context: Readonly<Record<string, unknown>>): StatementWords | null {
  return context.in_words === undefined ? null : statementWords.parse(context.in_words);
}

/** A piece of an abstract. `asks` marks the sentences that say what is not known. */
export const abstractPiece = z.strictObject({ text: z.string().min(1), asks: z.boolean() });
export type AbstractPiece = z.infer<typeof abstractPiece>;

/** Kept as `abstract` in the context of a wording that quotes only a part of it. */
export function abstractOf(context: Readonly<Record<string, unknown>>): AbstractPiece[] {
  return z.array(abstractPiece).parse(context.abstract ?? []);
}

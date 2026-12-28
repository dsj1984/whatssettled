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

/** The same statement as code for the program Lean, from a file that we may copy. */
const statementLean = z.strictObject({
  text: z.string().min(1),
  url: z.url(),
  license_spdx: z.string().min(1),
});
export type StatementLean = z.infer<typeof statementLean>;

/** Kept as `in_lean` in the context of a wording that is not formal itself. */
export function leanBeside(context: Readonly<Record<string, unknown>>): StatementLean | null {
  return context.in_lean === undefined ? null : statementLean.parse(context.in_lean);
}

/** A piece of an abstract. `asks` marks the sentences that say what is not known. */
export const abstractPiece = z.strictObject({ text: z.string().min(1), asks: z.boolean() });
export type AbstractPiece = z.infer<typeof abstractPiece>;

/** Kept as `abstract` in the context of a wording that quotes only a part of it. */
export function abstractOf(context: Readonly<Record<string, unknown>>): AbstractPiece[] {
  return z.array(abstractPiece).parse(context.abstract ?? []);
}

import { appendFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';

const featured = z.strictObject({
  /** A Lean name, or `erdos:` and a number. */
  problem: z.string().min(1),
  /** Replaces the title of the source. */
  title: z.string().min(1).optional(),
  aliases: z.array(z.string().min(1)).default([]),
  /** Labels by Lean name, in the order readers should see them. The rest follow. */
  statements: z.record(z.string(), z.string().min(1)).default({}),
});
export type Featured = z.output<typeof featured>;

const answer = z.strictObject({
  /** The entry that was looking for a problem, as `{source}:{native_id}`. */
  record: z.string().min(1),
  statement: z.string().regex(/^S[1-9]\d*$/),
  answer: z.enum(['same', 'variant', 'different']),
  on: z.iso.date(),
});
export type MatchAnswer = z.output<typeof answer>;

export interface Curation {
  readonly featured: readonly Featured[];
  readonly answers: readonly MatchAnswer[];
}

const answersFile = (repoRoot: string) => path.join(repoRoot, 'curation', 'matches.yaml');

export async function readCuration(repoRoot: string): Promise<Curation> {
  const read = async (file: string) => parse(await readFile(file, 'utf8')) ?? [];
  return {
    featured: z.array(featured).parse(await read(path.join(repoRoot, 'curation', 'featured.yaml'))),
    answers: z.array(answer).parse(await read(answersFile(repoRoot))),
  };
}

export async function saveAnswer(repoRoot: string, given: MatchAnswer): Promise<void> {
  const { record, statement, answer: verdict, on } = answer.parse(given);
  await appendFile(
    answersFile(repoRoot),
    `\n- record: ${JSON.stringify(record)}\n  statement: ${statement}\n  answer: ${verdict}\n  on: '${on}'\n`,
  );
}

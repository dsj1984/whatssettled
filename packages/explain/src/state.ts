import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { canonicalJson } from '@whatssettled/core';
import { z } from 'zod';
import { draftSchema } from './schema.ts';

const usd = z.number().nonnegative();
const entry = z.strictObject({
  id: z.string(),
  kind: z.enum(['formal', 'reference']),
  title: z.string(),
  url: z.string(),
  revision: z.string().nullable(),
  sha256: z.string(),
});

const batch = z.strictObject({
  /** Null while the request to create it is on its way. */
  id: z.string().nullable(),
  submitted_at: z.iso.datetime(),
  /** The most it can cost. It counts against the cap until the real figure is known. */
  reserved_usd: usd,
  settled: z
    .strictObject({ usd, input_tokens: z.int(), output_tokens: z.int(), at: z.iso.datetime() })
    .nullable(),
});

const item = z.strictObject({
  problem_id: z.string(),
  based_on: z.array(z.string()),
  prompt_version: z.string(),
  stage: z.enum(['draft', 'check']),
  /** 1, or 2 for the one redraft that SPEC 4.6 allows. */
  attempt: z.union([z.literal(1), z.literal(2)]),
  /** This stage came back empty once already. */
  retried: z.boolean(),
  /** Null while it waits to be sent. */
  batch_id: z.string().nullable(),
  draft: draftSchema.nullable(),
  /** What the second attempt must fix. */
  issues: z.array(z.string()),
  pack_sha256: z.string().nullable(),
  entries: z.array(entry),
  usd,
});
export type Item = z.infer<typeof item>;

const stateSchema = z.strictObject({
  batches: z.array(batch),
  items: z.array(item),
  /** Given up on. Tried again when the statement or the prompt changes. */
  dropped: z.array(
    z.strictObject({
      problem_id: z.string(),
      based_on: z.array(z.string()),
      prompt_version: z.string(),
      at: z.iso.datetime(),
      reasons: z.array(z.string()),
      usd,
    }),
  ),
  /** What each explanation was made from, and what it cost. */
  published: z.array(
    z.strictObject({
      explanation_id: z.string(),
      pack_sha256: z.string(),
      entries: z.array(entry),
      attempt: z.int(),
      usd,
      /** Remarks from the checker that did not stop it. */
      notes: z.array(z.string()),
    }),
  ),
});
export type ExplainState = z.infer<typeof stateSchema>;

export function emptyState(): ExplainState {
  return { batches: [], items: [], dropped: [], published: [] };
}

function fileIn(root: string): string {
  return path.join(root, 'state', 'explanations.json');
}

export async function readExplainState(root: string): Promise<ExplainState> {
  try {
    return stateSchema.parse(JSON.parse(await readFile(fileIn(root), 'utf8')));
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return emptyState();
    throw error;
  }
}

/** Written beside the old file first, so a crash cannot lose the record of what was spent. */
export async function writeExplainState(root: string, state: ExplainState): Promise<void> {
  const file = fileIn(root);
  await mkdir(path.dirname(file), { recursive: true });
  const text = JSON.stringify(JSON.parse(canonicalJson(stateSchema.parse(state))), null, 1);
  await writeFile(`${file}.new`, `${text}\n`);
  await rename(`${file}.new`, file);
}

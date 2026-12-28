import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { canonicalJson } from '@whatssettled/core';
import { z } from 'zod';
import { KEYS, type Key, ROUNDS } from './money.ts';
import { anyDraftSchema } from './schema.ts';

const usd = z.number().nonnegative();
const entry = z.strictObject({
  id: z.string(),
  kind: z.enum(['formal', 'question', 'brief', 'reference']),
  title: z.string(),
  url: z.string(),
  revision: z.string().nullable(),
  sha256: z.string(),
});

export const batchSchema = z.strictObject({
  /** Null while the request to create it is on its way. */
  id: z.string().nullable(),
  submitted_at: z.iso.datetime(),
  /** The most it can cost. It counts against the cap until the real figure is known. */
  reserved_usd: usd,
  settled: z
    .strictObject({ usd, input_tokens: z.int(), output_tokens: z.int(), at: z.iso.datetime() })
    .nullable(),
  /** The key that sent it, which alone can read it. Left out for the usual one before 2026-12-27. */
  key: z.enum(Object.keys(KEYS) as Key[]).optional(),
  /** Left out for a batch that the monthly cap covers. */
  round: z.enum(ROUNDS).optional(),
});

export type BatchRecord = z.infer<typeof batchSchema>;

const item = z.strictObject({
  problem_id: z.string(),
  based_on: z.array(z.string()),
  prompt_version: z.string(),
  stage: z.enum(['draft', 'check']),
  /** Counts the drafts, up to `MAX_ATTEMPTS`. */
  attempt: z.int().positive(),
  /** This stage came back empty once already. */
  retried: z.boolean(),
  /** Null while it waits to be sent. */
  batch_id: z.string().nullable(),
  draft: anyDraftSchema.nullable(),
  /** What the next attempt must fix. */
  issues: z.array(z.string()),
  pack_sha256: z.string().nullable(),
  entries: z.array(entry),
  usd,
});
export type Item = z.infer<typeof item>;

const stateSchema = z.strictObject({
  batches: z.array(batchSchema),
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

/** One JSON file in the state folder of the data repository. */
export class StateFile<T> {
  readonly #name: string;
  readonly #schema: z.ZodType<T>;
  readonly #empty: () => T;

  constructor(name: string, schema: z.ZodType<T>, empty: () => T) {
    this.#name = name;
    this.#schema = schema;
    this.#empty = empty;
  }

  #pathIn(root: string): string {
    return path.join(root, 'state', this.#name);
  }

  async read(root: string): Promise<T> {
    try {
      return this.#schema.parse(JSON.parse(await readFile(this.#pathIn(root), 'utf8')));
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        return this.#empty();
      }
      throw error;
    }
  }

  /** Written beside the old file first, so a crash cannot lose the record of what was spent. */
  async write(root: string, state: T): Promise<void> {
    const file = this.#pathIn(root);
    await mkdir(path.dirname(file), { recursive: true });
    const text = JSON.stringify(JSON.parse(canonicalJson(this.#schema.parse(state))), null, 1);
    await writeFile(`${file}.new`, `${text}\n`);
    await rename(`${file}.new`, file);
  }
}

export const explainState = new StateFile('explanations.json', stateSchema, emptyState);

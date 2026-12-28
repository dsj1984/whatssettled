import { z } from 'zod';
import { batchSchema, StateFile } from '../state.ts';

const part = z.strictObject({
  statement_id: z.string(),
  /** The version of the statement that the sentence is about. */
  based_on: z.string(),
  draft: z.string().nullable(),
  /** What the next attempt must fix. */
  issues: z.array(z.string()),
});
export type PartWork = z.infer<typeof part>;

/** A few parts of one problem that are asked about together. */
const item = z.strictObject({
  problem_id: z.string(),
  parts: z.array(part).min(1),
  prompt_version: z.string(),
  stage: z.enum(['part', 'part-check']),
  attempt: z.int().positive(),
  /** This stage came back empty once already. */
  retried: z.boolean(),
  /** Null while it waits to be sent. */
  batch_id: z.string().nullable(),
});
export type PartItem = z.infer<typeof item>;

const stateSchema = z.strictObject({
  batches: z.array(batchSchema),
  items: z.array(item),
  /** Given up on. Tried again when the statement or a prompt changes. */
  dropped: z.array(
    z.strictObject({
      statement_id: z.string(),
      based_on: z.string(),
      prompt_version: z.string(),
      reasons: z.array(z.string()),
    }),
  ),
});
export type PartState = z.infer<typeof stateSchema>;

export function emptyPartState(): PartState {
  return { batches: [], items: [], dropped: [] };
}

export const partState = new StateFile('parts.json', stateSchema, emptyPartState);

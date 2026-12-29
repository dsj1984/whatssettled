import { citation } from '@whatssettled/core';
import { z } from 'zod';
import { posedDraftSchema } from '../schema.ts';
import { batchSchema, StateFile } from '../state.ts';

const item = z.strictObject({
  explanation_id: z.string(),
  prompt_version: z.string(),
  stage: z.enum(['exact', 'exact-check']),
  /** Counts the drafts. */
  attempt: z.int().positive(),
  /** This stage came back empty once already. */
  retried: z.boolean(),
  /** Null while it waits to be sent. */
  batch_id: z.string().nullable(),
  draft: posedDraftSchema.shape.exact_statement.nullable(),
  /** What the next attempt must fix. */
  issues: z.array(z.string()),
  /** What the draft can cite. */
  entries: z.array(citation),
});
export type ExactItem = z.infer<typeof item>;

const stateSchema = z.strictObject({
  batches: z.array(batchSchema),
  items: z.array(item),
  /** Given up on. Tried again when a prompt changes. */
  dropped: z.array(
    z.strictObject({
      explanation_id: z.string(),
      prompt_version: z.string(),
      reasons: z.array(z.string()),
    }),
  ),
  /** The explanations that got a statement, and when. */
  added: z.array(
    z.strictObject({
      explanation_id: z.string(),
      prompt_version: z.string(),
      at: z.iso.datetime(),
    }),
  ),
});
export type ExactState = z.infer<typeof stateSchema>;

export function emptyExactState(): ExactState {
  return { batches: [], items: [], dropped: [], added: [] };
}

export const exactState = new StateFile('exact.json', stateSchema, emptyExactState);

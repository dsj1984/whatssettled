import { z } from 'zod';
import { batchSchema, StateFile } from '../state.ts';
import { outcomeDraftSchema } from './schema.ts';

const item = z.strictObject({
  problem_id: z.string(),
  explanation_id: z.string(),
  based_on: z.array(z.string()),
  prompt_version: z.string(),
  stage: z.enum(['outcome', 'outcome-check']),
  attempt: z.int().positive(),
  /** This stage came back empty once already. */
  retried: z.boolean(),
  /** Null while it waits to be sent. */
  batch_id: z.string().nullable(),
  draft: outcomeDraftSchema.nullable(),
  /** What the next attempt must fix. */
  issues: z.array(z.string()),
});
export type OutcomeItem = z.infer<typeof item>;

const stateSchema = z.strictObject({
  batches: z.array(batchSchema),
  items: z.array(item),
  /** Given up on. Tried again when the explanation is replaced or a prompt changes. */
  dropped: z.array(
    z.strictObject({
      problem_id: z.string(),
      explanation_id: z.string(),
      prompt_version: z.string(),
      reasons: z.array(z.string()),
    }),
  ),
});
export type OutcomeState = z.infer<typeof stateSchema>;

export function emptyOutcomeState(): OutcomeState {
  return { batches: [], items: [], dropped: [] };
}

export const outcomeState = new StateFile('outcomes.json', stateSchema, emptyOutcomeState);

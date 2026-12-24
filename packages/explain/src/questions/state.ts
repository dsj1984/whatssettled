import { z } from 'zod';
import { batchSchema, StateFile } from '../state.ts';

const item = z.strictObject({
  problem_id: z.string(),
  based_on: z.array(z.string()),
  prompt_version: z.string(),
  stage: z.enum(['question', 'question-check']),
  /** Counts the drafts, up to `MAX_ATTEMPTS`. */
  attempt: z.int().positive(),
  /** This stage came back empty once already. */
  retried: z.boolean(),
  /** Null while it waits to be sent. */
  batch_id: z.string().nullable(),
  draft: z.string().nullable(),
  /** What the next attempt must fix. */
  issues: z.array(z.string()),
});
export type QuestionItem = z.infer<typeof item>;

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
    }),
  ),
});
export type QuestionState = z.infer<typeof stateSchema>;

export function emptyQuestionState(): QuestionState {
  return { batches: [], items: [], dropped: [] };
}

export const questionState = new StateFile('questions.json', stateSchema, emptyQuestionState);

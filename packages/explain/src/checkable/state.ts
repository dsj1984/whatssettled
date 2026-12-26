import { z } from 'zod';
import { batchSchema, StateFile } from '../state.ts';
import { checkableSchema } from './schema.ts';

const item = z.strictObject({
  problem_id: z.string(),
  based_on: z.array(z.string()),
  prompt_version: z.string(),
  stage: z.enum(['screen', 'judge', 'judge-again']),
  /** The first reader said no, and a second one looks all the same, to test the first. */
  audit: z.boolean(),
  /** This stage came back empty once already. */
  retried: z.boolean(),
  /** Null while it waits to be sent. */
  batch_id: z.string().nullable(),
  /** What the first careful reader said. */
  answer: checkableSchema.nullable(),
});
export type CheckableItem = z.infer<typeof item>;

const stateSchema = z.strictObject({
  batches: z.array(batchSchema),
  items: z.array(item),
  /** Problems a computer cannot settle this way. Read again only when their statement changes. */
  no: z.array(
    z.strictObject({
      problem_id: z.string(),
      based_on: z.array(z.string()),
      prompt_version: z.string(),
      /** Who said no, or what went wrong. */
      by: z.string(),
      audit: z.boolean(),
    }),
  ),
});
export type CheckableState = z.infer<typeof stateSchema>;

export function emptyCheckableState(): CheckableState {
  return { batches: [], items: [], no: [] };
}

export const checkableState = new StateFile('checkable.json', stateSchema, emptyCheckableState);

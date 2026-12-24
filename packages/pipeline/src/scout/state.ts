import { batchSchema, StateFile } from '@whatssettled/explain';
import { z } from 'zod';
import { judgementSchema } from './judge.ts';

const candidate = z.strictObject({
  /** `owner/name` on GitHub, in the spelling GitHub uses. */
  repository: z.string(),
  stars: z.int(),
  /** SPDX, or null when none is stated. */
  license: z.string().nullable(),
  changed_on: z.iso.date(),
  /** How many of our records link to it. */
  links: z.int(),
});
export type Candidate = z.infer<typeof candidate>;

const waiting = candidate.extend({
  /** What the repository says of itself. Dropped once it has been judged. */
  about: z.string(),
  batch_id: z.string().nullable(),
});
export type WaitingCandidate = z.infer<typeof waiting>;

const judged = candidate.extend({
  judged_on: z.iso.date(),
  /** Null when the model gave no usable answer. */
  judgement: judgementSchema.nullable(),
  /** Whether an issue has told of it, or would have if it were good enough. */
  reported: z.boolean(),
});
export type JudgedCandidate = z.infer<typeof judged>;

const stateSchema = z.strictObject({
  searched_at: z.iso.datetime().nullable(),
  waiting: z.array(waiting),
  judged: z.array(judged),
  batches: z.array(batchSchema),
});
export type ScoutState = z.infer<typeof stateSchema>;

export const scoutState = new StateFile<ScoutState>('scout.json', stateSchema, () => ({
  searched_at: null,
  waiting: [],
  judged: [],
  batches: [],
}));

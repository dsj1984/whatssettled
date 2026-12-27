import { z } from 'zod';
import { batchSchema, StateFile } from '../state.ts';
import { foundNewsSchema } from './schema.ts';

const item = z.strictObject({
  problem_id: z.string(),
  prompt_version: z.string(),
  /** The first day that counts. */
  since: z.iso.date(),
  stage: z.enum(['news', 'news-check']),
  /** This stage came back empty once already. */
  retried: z.boolean(),
  /** Null while it waits to be sent. */
  batch_id: z.string().nullable(),
  found: foundNewsSchema.nullable(),
  usd: z.number().nonnegative(),
});
export type NewsItem = z.infer<typeof item>;

const result = z.strictObject({
  problem_id: z.string(),
  prompt_version: z.string(),
  since: z.iso.date(),
  verdict: z.enum(['none', 'confirmed', 'minor', 'wrong', 'unread', 'failed']),
  found: foundNewsSchema.nullable(),
  /** What the second reader said, or what went wrong. */
  reason: z.string(),
  usd: z.number().nonnegative(),
});
export type NewsResult = z.infer<typeof result>;

const stateSchema = z.strictObject({
  batches: z.array(batchSchema),
  items: z.array(item),
  /** What models say. No page shows it. */
  results: z.array(result),
});
export type NewsState = z.infer<typeof stateSchema>;

export function emptyNewsState(): NewsState {
  return { batches: [], items: [], results: [] };
}

export const newsState = new StateFile('news.json', stateSchema, emptyNewsState);

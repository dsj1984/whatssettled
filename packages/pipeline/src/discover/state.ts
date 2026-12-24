import { batchSchema, StateFile } from '@whatssettled/explain';
import { z } from 'zod';
import { readingSchema } from './reading.ts';

const lead = z.strictObject({
  paper_id: z.string(),
  problem_id: z.string(),
  rule: z.enum(['number', 'name']),
  /** What the reader gets. It is dropped once the paper has been read. */
  title: z.string(),
  abstract: z.string(),
  comments: z.string(),
  stage: z.enum(['read', 'check']),
  /** This stage came back without a usable answer once already. */
  retried: z.boolean(),
  /** Null while it waits to be sent. */
  batch_id: z.string().nullable(),
  /** What the first reader said, once it has. */
  reading: readingSchema.nullable(),
});
export type Lead = z.infer<typeof lead>;

const stateSchema = z.strictObject({
  /** For each feed, the newest day seen. The next run starts with that day again. */
  cursors: z.record(z.string(), z.iso.date()),
  leads: z.array(lead),
  /** For each website, the posts that its feed lists and that we have read. */
  visited: z.record(z.string(), z.array(z.string())).default({}),
  /** For each paper dealt with, a hash of what it said then. A changed abstract is read again. */
  seen: z.record(z.string(), z.string()),
  batches: z.array(batchSchema),
});
export type DiscoverState = z.infer<typeof stateSchema>;

export const discoverState = new StateFile<DiscoverState>('discover.json', stateSchema, () => ({
  cursors: {},
  leads: [],
  visited: {},
  seen: {},
  batches: [],
}));

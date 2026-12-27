import { batchSchema, StateFile } from '@whatssettled/explain';
import { z } from 'zod';
import { readingSchema } from './reading.ts';

const lead = z.strictObject({
  paper_id: z.string(),
  problem_id: z.string(),
  /** `title`: the paper has the words of our title in its own, which is a weaker lead. */
  rule: z.enum(['number', 'name', 'title']),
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

export function newLead(
  paperId: string,
  problemId: string,
  rule: Lead['rule'],
  { title, abstract, comments }: Pick<Lead, 'title' | 'abstract' | 'comments'>,
): Lead {
  return {
    paper_id: paperId,
    problem_id: problemId,
    rule,
    title,
    abstract,
    comments,
    stage: 'read',
    retried: false,
    batch_id: null,
    reading: null,
  };
}

const stateSchema = z.strictObject({
  /** For each feed, the newest day seen. The next run starts with that day again. */
  cursors: z.record(z.string(), z.iso.date()),
  leads: z.array(lead),
  /** For each website, the posts that its feed lists and that we have read. */
  visited: z.record(z.string(), z.array(z.string())).default({}),
  /**
   * For each paper dealt with, a hash of what it said then. A changed abstract is read again.
   * A released paper has one for each problem, so that a new problem finds old papers.
   */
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

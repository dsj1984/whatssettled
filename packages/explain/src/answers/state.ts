import { z } from 'zod';
import { batchSchema, StateFile } from '../state.ts';

/** Its abstract is read again from OpenAlex when it is needed, and never stored. */
const paper = z.strictObject({
  id: z.string(),
  doi: z.string().nullable(),
  title: z.string(),
  year: z.int(),
  quote: z.string(),
});
export type NamedPaper = z.infer<typeof paper>;

const item = z.strictObject({
  problem_id: z.string(),
  prompt_version: z.string(),
  stage: z.enum(['answers', 'answers-check']),
  /** This stage came back empty once already. */
  retried: z.boolean(),
  /** Null while it waits to be sent. */
  batch_id: z.string().nullable(),
  /** The papers of the last request, in the order the model saw them. */
  offered: z.array(paper),
  verdict: z.enum(['answered', 'partly']).nullable(),
  finding: z.string(),
  papers: z.array(paper),
});
export type AnswerItem = z.infer<typeof item>;

const result = z.strictObject({
  problem_id: z.string(),
  prompt_version: z.string(),
  verdict: z.enum(['answered', 'partly', 'not_answered', 'too_broad', 'failed']),
  finding: z.string(),
  papers: z.array(paper),
  /** What the second reader said, or what went wrong. */
  reason: z.string(),
});
export type AnswerResult = z.infer<typeof result>;

const stateSchema = z.strictObject({
  batches: z.array(batchSchema),
  items: z.array(item),
  /** What models say. No person has checked it, and no page shows it. */
  results: z.array(result),
});
export type AnswerState = z.infer<typeof stateSchema>;

export function emptyAnswerState(): AnswerState {
  return { batches: [], items: [], results: [] };
}

export const answerState = new StateFile('answers.json', stateSchema, emptyAnswerState);

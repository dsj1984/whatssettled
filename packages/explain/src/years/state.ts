import { z } from 'zod';
import { batchSchema, StateFile } from '../state.ts';
import { yearReplySchema } from './schema.ts';

/** What a year rests on, strongest first. Code decides it, never the model alone. */
export const EVIDENCE = [
  'two_sources',
  'stated',
  'paper_date',
  /** It quotes a text, and code did not find the passage there. */
  'unconfirmed',
  'hint',
  'memory',
] as const;
export type Evidence = (typeof EVIDENCE)[number];

const guess = z.strictObject({
  ...yearReplySchema.shape,
  quotes: z.array(
    z.strictObject({
      url: z.string(),
      quote: z.string(),
      /** Whether code found the passage, word for word, in the text it is said to be from. */
      confirmed: z.boolean(),
    }),
  ),
  evidence: z.enum(EVIDENCE),
  stage: z.enum(['years', 'years-search']),
});
export type YearGuess = z.infer<typeof guess>;

const item = z.strictObject({
  problem_id: z.string(),
  prompt_version: z.string(),
  /** We know the year, and the model is not told, so that its answers can be graded. */
  blind: z.boolean(),
  stage: z.enum(['years', 'years-search']),
  /** This stage came back empty once already. */
  retried: z.boolean(),
  /** Null while it waits to be sent. */
  batch_id: z.string().nullable(),
  guesses: z.array(guess),
  usd: z.number().nonnegative(),
});
export type YearItem = z.infer<typeof item>;

const result = item
  .pick({ problem_id: true, prompt_version: true, blind: true, guesses: true, usd: true })
  .extend({
    /** Why there is no guess from the last stage, or an empty string. */
    failed: z.string(),
  });

const stateSchema = z.strictObject({
  batches: z.array(batchSchema),
  items: z.array(item),
  /** Every guess is kept, the weaker ones too. No page shows them. */
  results: z.array(result),
});
export type YearState = z.infer<typeof stateSchema>;

export function emptyYearState(): YearState {
  return { batches: [], items: [], results: [] };
}

export const yearState = new StateFile('years.json', stateSchema, emptyYearState);

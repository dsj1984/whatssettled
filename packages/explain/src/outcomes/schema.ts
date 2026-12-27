import { readFileSync } from 'node:fs';
import { shortHash } from '@whatssettled/core';
import { z } from 'zod';

export const outcomeDraftSchema = z.strictObject({
  /** False when the texts do not give an answer to this question. */
  answered: z.boolean(),
  answer: z.array(z.strictObject({ text: z.string(), cites: z.array(z.string()) })),
  /** What the answer rests on. Compared with the texts, and never stored on a page. */
  quotes: z.array(z.strictObject({ entry: z.string(), quote: z.string() })),
});
export type OutcomeDraft = z.infer<typeof outcomeDraftSchema>;

/** Every issue blocks publication. */
export const outcomeCheckSchema = z.strictObject({
  issues: z.array(
    z.strictObject({
      type: z.enum(['wrong_answer', 'other_question', 'unsupported_fact', 'overclaim', 'unclear']),
      reason: z.string(),
    }),
  ),
});

function load(name: string): string {
  return readFileSync(new URL(`../../prompts/${name}.md`, import.meta.url), 'utf8');
}

export const OUTCOME_PROMPT = load('outcome');
export const OUTCOME_CHECK_PROMPT = load('outcome-check');

/** Stored with each answer. It changes by itself when a prompt does. */
export const OUTCOME_PROMPT_VERSION = `outcome-${shortHash(OUTCOME_PROMPT + OUTCOME_CHECK_PROMPT).slice(0, 8)}`;

import { readFileSync } from 'node:fs';
import { shortHash } from '@whatssettled/core';
import { z } from 'zod';

export const partDraftSchema = z.strictObject({
  parts: z.array(
    z.strictObject({
      statement_id: z.string(),
      /** Empty when the statement does not say enough. */
      text: z.string(),
    }),
  ),
});

/** Every issue blocks the sentence it is about, and no other. */
export const partCheckSchema = z.strictObject({
  issues: z.array(
    z.strictObject({
      statement_id: z.string(),
      type: z.enum(['wrong_claim', 'status_leak', 'same_as_other', 'unclear']),
      reason: z.string(),
    }),
  ),
});

function load(name: string): string {
  return readFileSync(new URL(`../../prompts/${name}.md`, import.meta.url), 'utf8');
}

export const PART_PROMPT = load('part');
export const PART_CHECK_PROMPT = load('part-check');

/** Stored with each sentence. It changes by itself when a prompt does. */
export const PART_PROMPT_VERSION = `part-${shortHash(PART_PROMPT + PART_CHECK_PROMPT).slice(0, 8)}`;

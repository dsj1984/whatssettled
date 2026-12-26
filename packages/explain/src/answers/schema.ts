import { readFileSync } from 'node:fs';
import { shortHash } from '@whatssettled/core';
import { z } from 'zod';

export const findingSchema = z.strictObject({
  verdict: z.enum(['answered', 'partly', 'not_answered', 'too_broad']),
  papers: z.array(z.strictObject({ number: z.int(), quote: z.string() })),
  finding: z.string(),
});

export const findingCheckSchema = z.strictObject({
  verdict: z.enum(['answered', 'partly', 'not_answered']),
  reason: z.string(),
});

function load(name: string): string {
  return readFileSync(new URL(`../../prompts/${name}.md`, import.meta.url), 'utf8');
}

export const ANSWERS_PROMPT = load('answers');
export const ANSWERS_CHECK_PROMPT = load('answers-check');

/** Stored with each result. It changes by itself when a prompt does. */
export const ANSWERS_PROMPT_VERSION = `answers-${shortHash(ANSWERS_PROMPT + ANSWERS_CHECK_PROMPT).slice(0, 8)}`;

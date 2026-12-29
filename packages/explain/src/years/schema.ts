import { readFileSync } from 'node:fs';
import { shortHash } from '@whatssettled/core';
import { z } from 'zod';

const year = z.int().nullable();
export const basisSchema = z.enum(['stated', 'paper_date', 'hint', 'memory']);

export const yearReplySchema = z.object({
  best: year,
  earliest: year,
  latest: year,
  basis: basisSchema,
  quotes: z.array(z.object({ url: z.string(), quote: z.string() })),
  note: z.string(),
});
export type YearReply = z.infer<typeof yearReplySchema>;

function load(name: string): string {
  return readFileSync(new URL(`../../prompts/${name}.md`, import.meta.url), 'utf8');
}

export const YEARS_PROMPT = load('years');
export const YEARS_SEARCH_PROMPT = `${YEARS_PROMPT}\n${load('years-search')}`;

/** Stored with each result. It changes by itself when a prompt does. */
export const YEARS_PROMPT_VERSION = `years-${shortHash(YEARS_SEARCH_PROMPT).slice(0, 8)}`;

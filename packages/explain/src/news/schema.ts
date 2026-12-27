import { readFileSync } from 'node:fs';
import { news, shortHash } from '@whatssettled/core';
import { z } from 'zod';

const { dated, text, source_title, source_url } = news.shape;

export const foundNewsSchema = z.strictObject({ dated, text, source_title, source_url });
export type FoundNews = z.infer<typeof foundNewsSchema>;

export const newsReplySchema = z.discriminatedUnion('news', [
  z.object({ news: z.literal(false) }),
  z.object({ news: z.literal(true), ...foundNewsSchema.shape }),
]);

export const newsCheckSchema = z.object({
  verdict: z.enum(['confirmed', 'minor', 'wrong', 'unread']),
  reason: z.string(),
  /** The line with the corrections of the second reader. */
  line: foundNewsSchema.nullish(),
});

function load(name: string): string {
  return readFileSync(new URL(`../../prompts/${name}.md`, import.meta.url), 'utf8');
}

export const NEWS_PROMPT = load('news');
export const NEWS_CHECK_PROMPT = load('news-check');

/** Stored with each result. It changes by itself when a prompt does. */
export const NEWS_PROMPT_VERSION = `news-${shortHash(NEWS_PROMPT + NEWS_CHECK_PROMPT).slice(0, 8)}`;

import { readFileSync } from 'node:fs';
import { shortHash } from '@whatssettled/core';
import { z } from 'zod';

export const screenSchema = z.strictObject({ possible: z.boolean() });

export const checkableSchema = z.strictObject({
  verdict: z.enum(['calculation', 'example', 'neither', 'unclear']),
  object: z.string(),
});
export type CheckableAnswer = z.infer<typeof checkableSchema>;

function load(name: string): string {
  return readFileSync(new URL(`../../prompts/${name}.md`, import.meta.url), 'utf8');
}

export const SCREEN_PROMPT = load('checkable-screen');
export const CHECKABLE_PROMPT = load('checkable');

/** Stored with each answer. It changes by itself when a prompt does. */
export const CHECKABLE_PROMPT_VERSION = `checkable-${shortHash(SCREEN_PROMPT + CHECKABLE_PROMPT).slice(0, 8)}`;

import { readFileSync } from 'node:fs';
import { shortHash } from '@whatssettled/core';
import { z } from 'zod';
import { posedDraftSchema } from '../schema.ts';

export const exactDraftSchema = z.strictObject({
  exact_statement: posedDraftSchema.shape.exact_statement,
});

function load(name: string): string {
  return readFileSync(new URL(`../../prompts/${name}.md`, import.meta.url), 'utf8');
}

export const EXACT_PROMPT = `${load('exact-only-draft')}\n${load('exact-draft')}`;
export const EXACT_CHECK_PROMPT = `${load('exact-only-check')}\n${load('exact-check')}`;

/** It changes by itself when a prompt does. */
export const EXACT_PROMPT_VERSION = `exact-${shortHash(EXACT_PROMPT + EXACT_CHECK_PROMPT).slice(0, 8)}`;

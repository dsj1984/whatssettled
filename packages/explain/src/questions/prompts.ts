import { readFileSync } from 'node:fs';
import { shortHash } from '@whatssettled/core';

function load(name: string): string {
  return readFileSync(new URL(`../../prompts/${name}.md`, import.meta.url), 'utf8');
}

export const QUESTION_PROMPT = load('question');
export const QUESTION_CHECK_PROMPT = load('question-check');

/** Stored with each question. It changes by itself when a prompt does. */
export const QUESTION_PROMPT_VERSION = `question-${shortHash(QUESTION_PROMPT + QUESTION_CHECK_PROMPT).slice(0, 8)}`;

export function writeRequest(
  description: string,
  draft: string | null,
  issues: readonly string[],
): string {
  if (draft === null) return `${description}\n\nWrite the question.`;
  return [
    description,
    `An earlier question had problems:\n\n<question>${draft}</question>`,
    `<problems>\n${issues.map((issue) => `- ${issue}`).join('\n')}\n</problems>`,
    'Write a better one.',
  ].join('\n\n');
}

export function checkRequest(description: string, draft: string): string {
  return `${description}\n\n<question>${draft}</question>\n\nCheck the question.`;
}

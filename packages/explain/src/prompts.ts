import { readFileSync } from 'node:fs';
import { shortHash } from '@whatssettled/core';
import type { Pack } from './pack.ts';
import type { Draft } from './schema.ts';

function load(name: string): string {
  return readFileSync(new URL(`../prompts/${name}.md`, import.meta.url), 'utf8');
}

export const DRAFT_PROMPT = load('draft');
export const CHECK_PROMPT = load('check');

/** Stored with each explanation. It changes by itself when a prompt does. */
export const PROMPT_VERSION = `mathematics-${shortHash(DRAFT_PROMPT + CHECK_PROMPT).slice(0, 8)}`;

function packText(pack: Pack): string {
  const names = pack.names.length > 0 ? `\nAlso called: ${pack.names.join('; ')}` : '';
  const parts = pack.parts
    .map(({ statement }) => `- ${statement.id} (${statement.role}): ${statement.label}`)
    .join('\n');
  const entries = pack.entries
    .map(
      ({ id, kind, title, text }) =>
        `<entry id="${id}" kind="${kind}" title=${JSON.stringify(title)}>\n${text}\n</entry>`,
    )
    .join('\n\n');
  return `Problem: ${pack.problem.title}${names}\n\nParts to describe:\n${parts}\n\n<pack>\n${entries}\n</pack>`;
}

export function draftRequest(pack: Pack): string {
  return `${packText(pack)}\n\nWrite the explanation.`;
}

export function redraftRequest(pack: Pack, draft: Draft, issues: readonly string[]): string {
  return [
    packText(pack),
    `An earlier draft had problems:\n\n<draft>\n${JSON.stringify(draft, null, 2)}\n</draft>`,
    `<problems>\n${issues.map((issue) => `- ${issue}`).join('\n')}\n</problems>`,
    'Write the explanation again. Fix every problem, keep what was good, and check that the changes bring in no new ones.',
  ].join('\n\n');
}

export function checkRequest(pack: Pack, draft: Draft): string {
  return `${packText(pack)}\n\n<draft>\n${JSON.stringify(draft, null, 2)}\n</draft>\n\nCheck the draft.`;
}

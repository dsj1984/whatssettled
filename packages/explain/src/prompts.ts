import { readFileSync } from 'node:fs';
import { shortHash } from '@whatssettled/core';
import { namedParts, type Pack, type Wording } from './pack.ts';
import type { Draft } from './schema.ts';

function load(name: string): string {
  return readFileSync(new URL(`../prompts/${name}.md`, import.meta.url), 'utf8');
}

interface Prompts {
  readonly draft: string;
  readonly check: string;
  /** Stored with each explanation. It changes by itself when a prompt does. */
  readonly version: string;
}

function promptsNamed(name: string, draft: string, check: string): Prompts {
  return { draft, check, version: `${name}-${shortHash(draft + check).slice(0, 8)}` };
}

const FIELDS = { draft: load('field-draft'), check: load('field-check') };

/** Formal wordings are mathematics. Those in words are every other field. */
export const PROMPTS: Readonly<Record<Wording, Prompts>> = {
  formal: promptsNamed('mathematics', load('draft'), load('check')),
  words: promptsNamed('fields', FIELDS.draft, FIELDS.check),
  posed: promptsNamed(
    'posed',
    `${FIELDS.draft}\n${load('posed-draft')}`,
    `${FIELDS.check}\n${load('posed-check')}`,
  ),
};

export const PROMPT_VERSIONS: Readonly<Record<Wording, string>> = {
  formal: PROMPTS.formal.version,
  words: PROMPTS.words.version,
  posed: PROMPTS.posed.version,
};

function packText(pack: Pack): string {
  const names = pack.names.length > 0 ? `\nAlso called: ${pack.names.join('; ')}` : '';
  const named = namedParts(
    pack.parts.map(({ statement }) => statement.id),
    pack.wording,
  );
  const parts = pack.parts
    .filter(({ statement }) => named.includes(statement.id))
    .map(({ statement }) => `- ${statement.id} (${statement.role}): ${statement.label}`)
    .join('\n');
  const entries = pack.entries
    .map(
      ({ id, kind, title, text }) =>
        `<entry id="${id}" kind="${kind}" title=${JSON.stringify(title)}>\n${text}\n</entry>`,
    )
    .join('\n\n');
  return `Problem: ${pack.problem.title}${names}\n\nParts to describe:\n${parts || 'None. Leave `parts` empty.'}\n\n<pack>\n${entries}\n</pack>`;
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

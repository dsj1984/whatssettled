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

const MATHEMATICS = { draft: load('draft'), check: load('check') };
const EXACT = { draft: load('exact-draft'), check: load('exact-check') };

/** The `-exact` ones also state the full question, which every posed problem needs. */
type PromptKind = Wording | 'formal-exact' | 'words-exact';

/** Formal wordings are mathematics. Those in words are every other field. */
export const PROMPTS: Readonly<Record<PromptKind, Prompts>> = {
  formal: promptsNamed('mathematics', MATHEMATICS.draft, MATHEMATICS.check),
  'formal-exact': promptsNamed(
    'mathematics-exact',
    `${MATHEMATICS.draft}\n${EXACT.draft}`,
    `${MATHEMATICS.check}\n${EXACT.check}`,
  ),
  'words-exact': promptsNamed(
    'fields-exact',
    `${FIELDS.draft}\n${EXACT.draft}`,
    `${FIELDS.check}\n${EXACT.check}`,
  ),
  words: promptsNamed('fields', FIELDS.draft, FIELDS.check),
  posed: promptsNamed(
    'posed',
    `${FIELDS.draft}\n${load('posed-draft')}`,
    `${FIELDS.check}\n${load('posed-check')}`,
  ),
};

export function promptsFor({ wording, exact }: Pick<Pack, 'wording' | 'exact'>): Prompts {
  return PROMPTS[exact && wording !== 'posed' ? (`${wording}-exact` as const) : wording];
}

export const PROMPT_VERSIONS: readonly string[] = Object.values(PROMPTS).map(
  ({ version }) => version,
);

export function packText(pack: Pack): string {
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

// Without this, half of the texts on papers said that the paper's summary names no use.
const NO_SOURCES = `Readers do not see the pack. Never speak of the source, the paper's summary or the \
list, and never say that no use is named: say what the subject is about instead. \
Do not say why people study it unless an entry says so: say what a yes and a no would tell.`;

export function draftRequest(pack: Pack): string {
  return `${packText(pack)}\n\nWrite the explanation. ${NO_SOURCES}`;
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

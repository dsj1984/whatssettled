import { shortHash, slugify } from '@whatssettled/core';
import type { ActorInput } from './facts.ts';

/** Some people type a mail address into a name field. We never keep them. */
function isMailAddress(word: string): boolean {
  const at = word.indexOf('@');
  return at > 0 && word.indexOf('.', at + 2) > 0;
}

export function cleanName(name: string): string {
  // Names come from public forms, so this splits instead of matching with one slow pattern.
  const cleaned = name
    .split(/([\s<>()[\]]+)/)
    .filter((word) => !isMailAddress(word))
    .join('')
    .replace(/\s+/g, ' ')
    .replace(/[<([] ?[>)\]]/g, '')
    .trim();
  return cleaned === '' ? 'Unnamed' : cleaned;
}

/**
 * The actor for a name as a source writes it. The ID comes from the name alone, so
 * two sources that name the same person agree, with or without accents.
 */
export function nameActor(
  written: string,
  kind: ActorInput['kind'] = 'person',
  url: string | null = null,
): ActorInput {
  const name = cleanName(written);
  return { id: slugify(name) || `actor-${shortHash(name)}`, name, kind, url, operator_id: null };
}

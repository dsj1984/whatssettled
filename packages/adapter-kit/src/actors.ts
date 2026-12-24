import { shortHash, slugify } from '@whatssettled/core';
import type { ActorInput } from './facts.ts';

/** Mail addresses that some people type into a name field. We never keep them. */
const MAIL_ADDRESS = /\s*[<([]?[^\s<>()[\]]+@[^\s<>()[\]]+\.[^\s<>()[\]]+[>)\]]?/g;

export function cleanName(name: string): string {
  const cleaned = name.replace(MAIL_ADDRESS, '').replace(/\s+/g, ' ').trim();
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

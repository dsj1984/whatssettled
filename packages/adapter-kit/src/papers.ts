import { slugify } from '@whatssettled/core';
import type { ActorInput } from './facts.ts';

/** A DOI as we compare it: lower case, without an address in front. */
export function normalizeDoi(doi: string): string {
  return doi
    .trim()
    .replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, '')
    .toLowerCase();
}

/** Old DOIs hold characters such as `<` and `#`, which a link must not. */
export function doiUrl(doi: string): string {
  return `https://doi.org/${encodeURI(doi).replaceAll('#', '%23').replaceAll('?', '%3F')}`;
}

/** The people behind one paper, who count as one. `key` is its DOI or another fixed name. */
export function teamActor(key: string, name: string, url: string): ActorInput {
  return { id: `study-${slugify(key)}`, name, kind: 'team', url, operator_id: null };
}

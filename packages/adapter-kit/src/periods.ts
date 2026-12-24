import { parseSpan, slugify } from '@whatssettled/core';
import type { ActorInput, FactsInput } from './facts.ts';

/** What sources that date historical periods have in common, so that their entries meet. */

/** "Phase 2" is another period at each site, so its name says too little to compare. */
const SAYS_LITTLE =
  /^(?:the|early|middle|late|initial|final|period|phase|stage|level|stratum|layer|horizon|epoch|unit|[a-z]?\d+[a-z]?|[ivx]+[a-z]?|[a-h])$/;

export function isNamedPeriod(name: string): boolean {
  const words = slugify(name).split('-');
  return /[a-z]/i.test(name) && !words.every((word) => SAYS_LITTLE.test(word));
}

/**
 * The same name in the same places, with the same narrower area if there is one. The
 * "Third Intermediate" and the "Third Intermediate Period" are one name.
 */
export function periodKey(name: string, places: readonly string[], area: string | null): string {
  const where = [...new Set(places.map((place) => slugify(place)))].sort();
  const bare = slugify(name).replace(/-period$/, '');
  return ['period', bare, where.join('+'), ...(area ? [slugify(area)] : [])].join(':');
}

const MAX_PLACES = 3;

export function placeText(places: readonly string[]): string {
  const more = places.length - MAX_PLACES;
  const named = more > 0 ? [...places.slice(0, MAX_PLACES), `${more} more`] : places;
  return new Intl.ListFormat('en', { type: 'conjunction' }).format(named);
}

export interface PeriodView {
  readonly name: string;
  readonly places: readonly string[];
  /** The area in the author's words, when that is narrower than the places. */
  readonly area: string | null;
  /** Written by `formatSpan`. */
  readonly span: string;
  readonly url: string;
  readonly published: string | null;
  /** Null when the source speaks for itself. */
  readonly author: ActorInput | null;
  readonly license: string;
  readonly opens: boolean;
}

/** One view on when a period began and ended, on the page that all such views share. */
export function periodFacts(view: PeriodView): FactsInput {
  const { name, places, area, span, author } = view;
  if (!parseSpan(span)) throw new Error(`${view.url} has dates we cannot read: ${span}`);
  const where = area ?? placeText(places);
  const key = periodKey(name, places, area);
  return {
    page: {
      key,
      title: `${name} (${where})`,
      names: [name],
      // Archeology, among the arts and humanities.
      subfields: ['1204'],
      opens: view.opens,
    },
    statements: [
      {
        key,
        role: 'main',
        label: 'When was it?',
        kind: 'natural',
        language: 'en',
        body: `When did the period “${name}” begin and end in this area: ${where}?`,
        identity_text: key,
        lean_name: null,
        context_json: {
          our_words: true,
          facts: [
            { name: 'Area', value: where },
            ...(area ? [{ name: 'Places', value: placeText(places) }] : []),
          ],
        },
        license_spdx: view.license,
      },
    ],
    actors: author ? [author] : [],
    positions: [
      {
        statement_key: key,
        tier: 'interpretive',
        value: 'argued',
        original_word: span,
        source_url: view.url,
        asserted_at: view.published,
        said_by: author?.id ?? null,
      },
    ],
  };
}

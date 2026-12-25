import type { Tier } from '@whatssettled/core';
import type { FactsInput } from './facts.ts';
import { decodeEntities } from './html.ts';

/** What the readers of lists on Wikipedia share. They take facts and links, and no text. */

/** The part of a page below one heading, up to the next one of the same or a higher level. */
export function wikiSection(html: string, id: string): string {
  const start = [2, 3, 4].map((level) => ({ level, at: html.indexOf(`<h${level} id="${id}"`) }));
  const found = start.find(({ at }) => at !== -1);
  if (!found) throw new Error(`The page has no section ${id}`);
  const rest = html.slice(found.at + 1);
  const end = rest.search(new RegExp(`<h[2-${found.level}] `));
  return end === -1 ? rest : rest.slice(0, end);
}

/** The article that a piece of the page opens with. Null for one that does not exist. */
export function wikiArticle(html: string): string | null {
  const [, tag = '', address = ''] = /^\s*(<a\b[^>]*\bhref="([^"]*)"[^>]*>)/.exec(html) ?? [];
  if (/redlink=1|class="[^"]*\bnew\b/.test(tag)) return null;
  const url = decodeEntities(address);
  return /^https:\/\/en\.wikipedia\.org\/wiki\/[^?]+$/.test(url) ? encodeURI(decodeURI(url)) : null;
}

export interface ListedQuestion {
  /** Names the question for good, such as `script:linear-b`. */
  readonly key: string;
  /** The page, when another source has one for the same question. Otherwise the key. */
  readonly page?: string;
  readonly title: string;
  readonly names?: readonly string[];
  readonly label: string;
  /** The question in our own words, or null when the title says enough. */
  readonly question: string | null;
  readonly subfield: string;
  readonly tier: Tier;
  readonly value:
    | 'solved_unspecified'
    | 'stated_open'
    | 'discarded'
    | 'awarded'
    | 'confirmed'
    | 'candidate';
  /** What the list says, such as "strongly solved, 1995". */
  readonly word: string;
  readonly url: string;
  /** The article about it. The same as the list when it has none. */
  readonly article: string;
  /** False for an entry that keeps an older page up to date and is no reason to make one. */
  readonly opens?: boolean;
  /** The day the source said so, where it gives one. */
  readonly on?: string | null;
  /** Who calls it so, when the source passes on the word of somebody else. */
  readonly saidBy?: NonNullable<FactsInput['actors']>[number];
  /** What else the list says, such as who asked it. */
  readonly facts?: readonly {
    readonly name: string;
    readonly value: string;
    readonly url?: string;
  }[];
}

/** One question that a list calls settled or open, on a page of its own. */
export function listedFacts(question: ListedQuestion): FactsInput {
  const { key, page = key, title, names = [], label, tier, value, word, url } = question;
  const facts = [
    ...(question.facts ?? []),
    ...(question.article === url.split('#')[0]
      ? []
      : [{ name: 'More about it', value: 'Wikipedia', url: question.article }]),
  ];
  return {
    page: {
      key: page,
      title,
      names: [...names],
      subfields: [question.subfield],
      // The other source named its page, and that name stays.
      ...(page === key ? { opens: question.opens ?? true } : { opens: 'alone' as const }),
    },
    statements: [
      {
        key,
        role: 'main',
        label,
        kind: 'natural',
        language: 'en',
        body: question.question,
        identity_text: key,
        lean_name: null,
        context_json: {
          ...(question.question ? { our_words: true } : {}),
          ...(facts.length > 0 ? { facts } : {}),
        },
        license_spdx: null,
      },
    ],
    positions: [
      {
        statement_key: key,
        tier,
        value,
        original_word: word,
        source_url: url,
        // Most lists give the year of the answer, and not of the edit that says so.
        asserted_at: question.on ?? null,
        said_by: question.saidBy?.id ?? null,
      },
    ],
    ...(question.saidBy ? { actors: [question.saidBy] } : {}),
  };
}

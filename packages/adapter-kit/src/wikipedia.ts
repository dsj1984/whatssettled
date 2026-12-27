import { type StatementTopicInput, statementTopic, type Tier } from '@whatssettled/core';
import type { FactsInput } from './facts.ts';
import { decodeEntities, htmlToText } from './html.ts';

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

/** A line of the table of contents, such as "2.2 Quantum gravity". */
const CONTENTS = /^\d{1,2}(?:\.\d+)* \p{Lu}/u;

export interface WikiPiece {
  /** Headings count as `#` and their address. */
  readonly text: string;
  readonly html: string;
}

/** Every entry of a list, first cell of a row and heading, above the notes. */
export function wikiPieces(html: string): WikiPiece[] {
  // Data for the editor of Wikipedia, which holds tags of its own.
  const clean = html.replace(/ data-mw=(?:"[^"]*"|'[^']*')/g, '');
  const start = clean.search(/<h2\b/);
  const notes = clean.search(/<h2 id="(?:See_also|Notes|References)"/);
  const body = clean.slice(start, notes === -1 ? undefined : notes);
  const parts = body.matchAll(
    /<h[2-4] id="([^"]*)"|<(?:li|dt)\b[^>]*>(.*?)(?=<\/li>|<\/dt>|<ul\b|<dl\b)|<tr\b[^>]*>\s*<t[dh]\b[^>]*>(.*?)<\/t[dh]>/gs,
  );
  return [...parts]
    .map(([, heading, entry, cell]) => {
      const part = entry ?? cell ?? '';
      return { text: heading === undefined ? htmlToText(part) : `#${heading}`, html: part };
    })
    .filter(({ text }) => !CONTENTS.test(text));
}

/**
 * The cells of every row, in all tables with borders, without the numbers of the notes. A cell that
 * stands beside several rows is in each of them.
 */
export function wikiRows(html: string): string[][] {
  const clean = html
    .replace(/ data-mw=(?:"[^"]*"|'[^']*')/g, '')
    .replace(/<sup\b[^>]*class="[^"]*reference.*?<\/sup>/gs, '');
  const tables = clean.matchAll(/<table\b[^>]*class="[^"]*wikitable.*?<\/table>/gs);
  return [...tables].flatMap(([table]) => {
    /** By column: a cell that goes on, and for how many more rows. */
    const open = new Map<number, { cell: string; left: number }>();
    return [...table.matchAll(/<tr\b.*?<\/tr>/gs)].map(([tr]) => {
      const cells = [...tr.matchAll(/<t[dh]\b([^>]*)>(.*?)<\/t[dh]>/gs)];
      const row: string[] = [];
      for (;;) {
        const above = open.get(row.length);
        if (above && above.left > 0) {
          above.left -= 1;
          row.push(above.cell);
          continue;
        }
        const next = cells.shift();
        if (!next) return row;
        const [, attributes = '', cell = ''] = next;
        const left = Number(/\browspan="(\d+)"/.exec(attributes)?.[1] ?? 1) - 1;
        open.set(row.length, { cell, left });
        row.push(cell);
      }
    });
  });
}

export interface ListedQuestion {
  /** Names the question for good, such as `script:linear-b`. */
  readonly key: string;
  /** The page, when another source has one for the same question. Otherwise the key. */
  readonly page?: string;
  /** Pages that are gone because this one asks the same. Their addresses lead here. */
  readonly replaces?: readonly string[] | undefined;
  readonly title: string;
  readonly names?: readonly string[];
  readonly label: string;
  /** The question in our own words, or null when the title says enough. */
  readonly question: string | null;
  /** What the source writes about it, copied. It takes the place of a question. */
  readonly quote?: { readonly text: string; readonly license: string } | undefined;
  readonly subfield: string;
  /** More subfields that it belongs to, in the same tier. */
  readonly also?: readonly string[] | undefined;
  readonly tier: Tier;
  readonly value:
    | 'proved'
    | 'disproved'
    | 'independent'
    | 'solved_unspecified'
    | 'open'
    | 'stated_open'
    | 'discarded'
    | 'argued'
    | 'awarded'
    | 'confirmed'
    | 'mixed'
    | 'partly_settled'
    | 'not_replicated'
    | 'unlikely'
    | 'inconclusive'
    | 'refuted'
    | 'disputed'
    | 'candidate'
    | 'assessed_high'
    | 'assessed_medium'
    | 'assessed_low';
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
  /** The entries, for a page about a whole topic. */
  readonly topic?: StatementTopicInput;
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
      subfields: [question.subfield, ...(question.also ?? [])],
      ...(question.replaces ? { replaces: [...question.replaces] } : {}),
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
        body: question.quote?.text ?? question.question,
        identity_text: key,
        lean_name: null,
        context_json: {
          ...(question.question ? { our_words: true } : {}),
          ...(facts.length > 0 ? { facts } : {}),
          ...(question.topic ? { topic: statementTopic.parse(question.topic) } : {}),
        },
        license_spdx: question.quote?.license ?? null,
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

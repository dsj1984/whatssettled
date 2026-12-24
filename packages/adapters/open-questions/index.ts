import {
  defineAdapter,
  htmlToText,
  listedFacts,
  type RawItem,
  wikiArticle,
} from '@whatssettled/adapter-kit';
import { placeOfOwnField, placeOfSubfield } from '@whatssettled/core';
import { z } from 'zod';
import { ARTICLES, manifest } from './manifest.ts';
import { ENTRIES } from './names.ts';

/** What each article calls its entries. The others are lists of "unsolved" problems. */
const WORDS: Readonly<Record<string, string>> = {
  List_of_philosophical_problems: 'philosophical problem',
  Undeciphered_writing_systems: 'undeciphered',
  List_of_unsolved_historical_mysteries_and_proposed_explanations: 'unresolved',
};
const SCRIPTS = 'Undeciphered_writing_systems';

const fieldsSchema = z.object({ list: z.string() });

/** A line of the table of contents, such as "2.2 Quantum gravity". */
const CONTENTS = /^\d{1,2}(?:\.\d+)* \p{Lu}/u;

interface Piece {
  /** Headings count as `#` and their address. */
  readonly text: string;
  readonly html: string;
}

/** Every entry of a list, first cell of a row and heading, above the notes. */
export function piecesOf(html: string): Piece[] {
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

function listOf(item: RawItem): string {
  const list = decodeURIComponent(item.url.slice(ARTICLES.length));
  if (!(list in ENTRIES)) throw new Error(`${item.name} is not one of the lists`);
  return list;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const list = listOf(item);
    const pieces = piecesOf(item.body);
    return Object.entries(ENTRIES[list] ?? {}).flatMap(([id, { find, title }]) => {
      const piece =
        pieces.find(({ text }) => text.startsWith(find)) ??
        pieces.find(({ text }) => text.includes(find));
      if (!piece) return [];
      return [
        {
          native_id: id,
          url: wikiArticle(piece.html) ?? item.url,
          title,
          fields: { list },
        },
      ];
    });
  },

  emit(record) {
    const { list } = fieldsSchema.parse(record.fields);
    const entry = ENTRIES[list]?.[record.native_id];
    if (!entry) throw new Error(`${record.native_id} is not in names.ts`);
    const [, own] = /^own:(.*)/.exec(entry.subfield) ?? [];
    const place = own ? placeOfOwnField(own) : placeOfSubfield(entry.subfield);
    if (!place) throw new Error(`There is no subfield ${entry.subfield}`);
    const isScript = list === SCRIPTS;
    return listedFacts({
      key: `${isScript ? 'script' : 'question'}:${record.native_id}`,
      title: entry.title,
      label: isScript ? 'Can it be read?' : 'The question',
      question: isScript ? `Can we read this ancient writing: ${entry.title}?` : entry.question,
      subfield: entry.subfield,
      tier: place.tier,
      value: 'stated_open',
      word: WORDS[list] ?? 'unsolved',
      url: ARTICLES + list,
      article: record.url,
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 220, maxChangePct: 20, maxGonePct: 20 },
});

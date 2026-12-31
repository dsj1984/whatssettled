import {
  defineAdapter,
  listedFacts,
  type RawItem,
  wikiArticle,
  wikiPieces,
} from '@whatssettled/adapter-kit';
import { placeOfCode } from '@whatssettled/core';
import { z } from 'zod';
import { ARTICLES, manifest } from './manifest.ts';
import { ENTRIES } from './names.ts';

/** What each article calls its entries. The others are lists of "unsolved" problems. */
const WORDS: Readonly<Record<string, string>> = {
  List_of_philosophical_problems: 'philosophical problem',
  Langlands_program: 'conjecture',
  Undeciphered_writing_systems: 'undeciphered',
  List_of_unsolved_historical_mysteries_and_proposed_explanations: 'unresolved',
};
const SCRIPTS = 'Undeciphered_writing_systems';

const fieldsSchema = z.object({ list: z.string() });

function listOf(item: RawItem): string {
  const list = decodeURIComponent(item.url.slice(ARTICLES.length));
  if (!(list in ENTRIES)) throw new Error(`${item.name} is not one of the lists`);
  return list;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '6',

  parse(item) {
    const list = listOf(item);
    // Categories have short addresses, and articles have whole ones.
    const pieces = wikiPieces(item.body.replaceAll('href="/wiki/', `href="${ARTICLES}`));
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
    const tier = entry.subfield.startsWith('msc:') ? 'formal' : placeOfCode(entry.subfield)?.tier;
    if (!tier) throw new Error(`There is no subfield ${entry.subfield}`);
    const isScript = list === SCRIPTS;
    return listedFacts({
      key: `${isScript ? 'script' : 'question'}:${record.native_id}`,
      title: entry.title,
      names: entry.names ?? [],
      label: isScript ? 'Can it be read?' : 'The question',
      question: isScript ? `Can we read this ancient writing: ${entry.title}?` : entry.question,
      subfield: entry.subfield,
      tier,
      value: 'stated_open',
      word: WORDS[list] ?? 'unsolved',
      url: ARTICLES + list,
      article: record.url,
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 220, maxChangePct: 20, maxGonePct: 20 },
});

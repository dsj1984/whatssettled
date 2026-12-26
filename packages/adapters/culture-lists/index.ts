import {
  defineAdapter,
  listedFacts,
  type RawItem,
  wikiArticle,
  wikiPieces,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { ARTICLES, manifest } from './manifest.ts';
import { QUESTIONS } from './names.ts';

const fieldsSchema = z.object({ list: z.string() });

const listOf = (item: RawItem) => decodeURIComponent(item.url.slice(ARTICLES.length));

/** Problems of philosophy, religious hoaxes and forgeries, and works of music, books and art that are doubtful, forged or lost. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse(item) {
    const list = listOf(item);
    const category = QUESTIONS[list];
    if (!category) throw new Error(`${item.name} is not one of the categories`);
    // Categories have short addresses, and articles have whole ones.
    const pieces = wikiPieces(item.body.replaceAll('href="/wiki/', `href="${ARTICLES}`));
    return Object.entries(category.entries).flatMap(([id, { find, title }]) => {
      const piece = pieces.find(({ text }) => text === find);
      if (!piece) return [];
      return [{ native_id: id, url: wikiArticle(piece.html) ?? item.url, title, fields: { list } }];
    });
  },

  emit(record) {
    const { list } = fieldsSchema.parse(record.fields);
    const category = QUESTIONS[list];
    const entry = category?.entries[record.native_id];
    if (!category || !entry) throw new Error(`${record.native_id} is not in names.ts`);
    const { title, question, answer } = entry;
    return listedFacts({
      key: `culture:${record.native_id}`,
      title,
      question,
      label: 'The question',
      subfield: category.subfield,
      tier: 'interpretive',
      value: answer ? 'solved_unspecified' : 'stated_open',
      word: category.word,
      url: ARTICLES + list,
      article: record.url,
      ...(answer ? { facts: [{ name: 'The answer', value: answer }] } : {}),
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 160, maxChangePct: 20, maxGonePct: 20 },
});

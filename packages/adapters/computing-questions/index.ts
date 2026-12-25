import { defineAdapter, listedFacts, wikiArticle, wikiPieces } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { ARTICLES, manifest } from './manifest.ts';
import { ENTRIES } from './names.ts';

const fieldsSchema = z.object({ list: z.string() });

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const list = decodeURIComponent(item.url.slice(ARTICLES.length));
    const entries = ENTRIES[list];
    if (!entries) throw new Error(`${item.name} is not one of the lists`);
    // Categories have short addresses, and articles have whole ones.
    const pieces = wikiPieces(item.body.replaceAll('href="/wiki/', `href="${ARTICLES}`));
    return Object.entries(entries).flatMap(([id, { find, title }]) => {
      const piece =
        pieces.find(({ text }) => text.startsWith(find)) ??
        pieces.find(({ text }) => text.includes(find));
      if (!piece) return [];
      return [{ native_id: id, url: wikiArticle(piece.html) ?? item.url, title, fields: { list } }];
    });
  },

  emit(record) {
    const { list } = fieldsSchema.parse(record.fields);
    const entry = ENTRIES[list]?.[record.native_id];
    if (!entry) throw new Error(`${record.native_id} is not in names.ts`);
    return listedFacts({
      key: `question:${record.native_id}`,
      title: entry.title,
      label: 'The question',
      question: entry.question,
      subfield: 'msc:68',
      tier: 'formal',
      value: 'stated_open',
      word: 'unsolved',
      url: ARTICLES + list,
      article: record.url,
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 33, maxChangePct: 20, maxGonePct: 20 },
});

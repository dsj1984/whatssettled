import {
  defineAdapter,
  htmlToText,
  listedFacts,
  wikiArticle,
  wikiPieces,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { manifest } from './manifest.ts';

const A_MASTER = /\b(?:Masters?|Painter|Monogrammist|Illustratore)\b|^Maître /;

/** The article gives this one a name: Joos van Cleve. */
const KNOWN: ReadonlySet<string> = new Set(['master-of-the-death-of-the-virgin-painter']);

/** "Who was the Master of Moulins", but "Who was Master E. S." */
export const askWho = (name: string) => {
  const article = /^Master (?!of |with )/.test(name) ? '' : 'the ';
  return `Who ${/\bMasters\b/.test(name) ? 'were' : 'was'} ${article}${name}?`;
};

/** Artists known only by their work, whom historians named after it. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse(item) {
    const pieces = wikiPieces(item.body);
    const from = pieces.findIndex(({ text }) => text === '#Artists');
    // The last part is on those who have their names back.
    const to = pieces.findIndex(({ text }) => text.startsWith('#Artists_whose_names'));
    if (from === -1 || to < from) throw new Error('The list has changed its parts');
    const masters = pieces.slice(from, to).flatMap(({ html }) => {
      const url = wikiArticle(html);
      const title = htmlToText(/<a\b[^>]*>(.*?)<\/a>/s.exec(html)?.[1] ?? '');
      const native_id = slugify(title);
      if (!url || !A_MASTER.test(title) || KNOWN.has(native_id)) return [];
      return [{ native_id, url, title, fields: {} }];
    });
    return [...new Map(masters.map((master) => [master.native_id, master])).values()];
  },

  emit(record) {
    const name = record.title ?? record.native_id;
    return listedFacts({
      key: `anonymous-master:${record.native_id}`,
      title: askWho(name),
      names: [name],
      label: /\bMasters\b/.test(name) ? 'The artists' : 'The artist',
      question: /\bMasters\b/.test(name)
        ? 'Historians gave this name to a group of artists whose own names are not known. Who belonged to it?'
        : 'Historians gave this name to an artist whose own name is not known. Who was it?',
      subfield: '1213',
      tier: 'interpretive',
      value: 'stated_open',
      word: 'anonymous master',
      url: manifest.homeUrl,
      article: record.url,
    });
  },

  shapeOf: (item) => adapter.parse(item).map(({ title }) => ({ title: typeof title })),
  guards: { minRecords: 150, maxChangePct: 20, maxGonePct: 15 },
});

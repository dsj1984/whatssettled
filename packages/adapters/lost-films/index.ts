import {
  defineAdapter,
  htmlToText,
  listedFacts,
  type ParsedRecord,
  type RawItem,
  readStatus,
  wikiArticle,
  wikiRows,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { ARTICLES, FOUND, LOST, manifest } from './manifest.ts';

/** The list that a film stands on is its status. */
const STATUSES = { 'lost film': 'stated_open', 'rediscovered film': 'solved_unspecified' } as const;

const fieldsSchema = z.object({
  list: z.string(),
  year: z.string(),
  director: z.string().nullable(),
  status: z.string(),
});

/**
 * The films of one list that have an article of their own. The lists of lost films name many that
 * have none, and the list of rediscovered ones nearly none, so counting those would be unfair.
 */
function filmsOn(list: string, html: string): ParsedRecord[] {
  const status: keyof typeof STATUSES = list === FOUND ? 'rediscovered film' : 'lost film';
  return wikiRows(html).flatMap(([when = '', film = '', by = '']) => {
    const year = htmlToText(when);
    const url = wikiArticle(film.replace(/^(?:\s|<(?:i|b|span)\b[^>]*>)+/, ''));
    const title = htmlToText(/<a\b[^>]*>(.*?)<\/a>/s.exec(film)?.[1] ?? '');
    if (!/^\d{4}$/.test(year) || !url || !title) return [];
    return [
      {
        native_id: `${slugify(title)}-${year}`,
        url,
        title,
        fields: { list, year, director: htmlToText(by) || null, status },
      },
    ];
  });
}

/** A film on two lists counts as found. */
function filmsIn(item: RawItem): ParsedRecord[] {
  const found = filmsOn(FOUND, item.context[FOUND] ?? '');
  const articles = new Set(found.map(({ url }) => url));
  const lost = LOST.flatMap((list) => filmsOn(list, item.context[list] ?? ''));
  const films = [...lost.filter(({ url }) => !articles.has(url)), ...found];
  return [...new Map(films.map((film) => [film.native_id, film])).values()];
}

/** Films that nobody can show any more, and those that were thought lost and turned up. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  // All lists in one item, so that a film that is found moves from one to the other in one step.
  async *fetch({ http }) {
    const context: Record<string, string> = {};
    for (const list of [...LOST, FOUND]) context[list] = (await http.get(ARTICLES + list)).body;
    yield { name: 'films', url: ARTICLES + FOUND, body: '', context };
  },

  parse: filmsIn,

  emit(record) {
    const { list, year, director, status } = fieldsSchema.parse(record.fields);
    const name = record.title ?? record.native_id;
    const value = readStatus(STATUSES, status);
    return listedFacts({
      key: `lost-film:${record.native_id}`,
      title: `Is there a copy of the film “${name}” (${year})?`,
      names: [name],
      label: 'The film',
      question: null,
      subfield: 'own:film',
      tier: 'interpretive',
      value,
      word: status,
      url: ARTICLES + list,
      article: record.url,
      facts: [
        ...(value === 'solved_unspecified'
          ? [
              {
                name: 'The answer',
                value: 'Yes. It was thought lost, and at least a part was found',
              },
            ]
          : []),
        { name: 'Year', value: year },
        ...(director ? [{ name: 'Director', value: director }] : []),
      ],
    });
  },

  shapeOf: (item) => filmsIn(item).map(({ fields }) => fields),
  guards: { minRecords: 850, maxChangePct: 20, maxGonePct: 15 },
});

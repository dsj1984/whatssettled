import {
  defineAdapter,
  htmlToText,
  listedFacts,
  wikiArticle,
  wikiSection,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const SECTIONS = { Solved_games: 'solved', 'Weak-solves': 'weakly solved' } as const;

/**
 * Of the third section only the two that nobody has solved on the board people play on. The
 * others there are families of games, or are open for some sizes of the board only.
 */
const PARTLY = { id: 'Partially_solved_games', how: 'partially solved', names: ['Chess', 'Go'] };

/** As for conjectures: a newer result gets time to be checked by others first. */
const LAST_YEAR = 2023;

const YEAR = /\b(?:19|20)\d{2}\b/;

const fieldsSchema = z.object({ how: z.string(), year: z.string().nullable() });

export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse(item) {
    const solvedGames = Object.entries(SECTIONS).flatMap(([id, solved]) =>
      wikiSection(item.body, id)
        .split(/(?=<dt\b)/)
        .slice(1)
        .flatMap((part) => {
          const [, name = '', about = ''] = /^<dt\b[^>]*>(.*?)<\/dt>(.*)$/s.exec(part) ?? [];
          const text = htmlToText(about.replace(/<\/?d[dl]\b[^>]*>/g, ' '));
          const title = htmlToText(name).replace(/ \(a game of [^)]*\)$/, '');
          // The list says so itself where a solution is in doubt.
          if (title === '' || /contested|claimed|disputed/i.test(text)) return [];
          // The year and the kind of solution belong together only in the same sentence.
          const sentences = text.split(/(?<=[a-z)\d]{2}\.)\s+/).filter((s) => /solved/i.test(s));
          const first = sentences.find((s) => YEAR.test(s)) ?? sentences[0] ?? '';
          const year = YEAR.exec(first)?.[0] ?? null;
          if (Number(year ?? 0) > LAST_YEAR) return [];
          const how = /\b(?:ultra-weakly|weakly|strongly) solved\b/i.exec(first)?.[0].toLowerCase();
          return [
            {
              native_id: slugify(title),
              url: wikiArticle(name) ?? manifest.homeUrl,
              title,
              fields: { how: how ?? solved, year },
            },
          ];
        }),
    );
    const openGames = wikiSection(item.body, PARTLY.id)
      .split(/(?=<dt\b)/)
      .flatMap((part) => {
        const [, name = ''] = /^<dt\b[^>]*>(.*?)<\/dt>/s.exec(part) ?? [];
        const title = htmlToText(name);
        if (!PARTLY.names.includes(title)) return [];
        return [
          {
            native_id: slugify(title),
            url: wikiArticle(name) ?? manifest.homeUrl,
            title,
            fields: { how: PARTLY.how, year: null },
          },
        ];
      });
    return [...solvedGames, ...openGames];
  },

  emit(record) {
    const { how, year } = fieldsSchema.parse(record.fields);
    const name = record.title ?? record.native_id;
    return listedFacts({
      key: `game:${record.native_id}`,
      title: `${name}: who wins with perfect play`,
      names: [name],
      label: 'The game',
      question: `Who wins ${name}, or is it a draw, when nobody makes a mistake?`,
      subfield: 'own:games',
      tier: 'computational',
      value: how === PARTLY.how ? 'stated_open' : 'solved_unspecified',
      word: year ? `${how}, ${year}` : how,
      url: manifest.homeUrl,
      article: record.url,
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 18, maxChangePct: 20, maxGonePct: 20 },
});

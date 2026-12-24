import {
  defineAdapter,
  htmlToText,
  settledFacts,
  wikiArticle,
  wikiSection,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/** The third section, "Partially solved games", holds chess and Go, which are open. */
const SECTIONS = { Solved_games: 'solved', 'Weak-solves': 'weakly solved' } as const;

/** As for conjectures: a newer result gets time to be checked by others first. */
const LAST_YEAR = 2023;

const YEAR = /\b(?:19|20)\d{2}\b/;

/** Computational theory and mathematics. */
const THEORY = '1703';

const fieldsSchema = z.object({ how: z.string(), year: z.string().nullable() });

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return Object.entries(SECTIONS).flatMap(([id, solved]) =>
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
  },

  emit(record) {
    const { how, year } = fieldsSchema.parse(record.fields);
    const name = record.title ?? record.native_id;
    return settledFacts({
      key: `game:${record.native_id}`,
      title: `${name}: who wins with perfect play`,
      names: [name],
      label: 'The game',
      question: `Who wins ${name}, or is it a draw, when nobody makes a mistake?`,
      subfield: THEORY,
      tier: 'computational',
      value: 'solved_unspecified',
      word: year ? `${how}, ${year}` : how,
      url: manifest.homeUrl,
      article: record.url,
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 18, maxChangePct: 20, maxGonePct: 20 },
});

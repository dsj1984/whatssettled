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

const SOLVED = 'Problems_solved_in_the_past_30_years';

/** An answer from a few years ago can still fall, so a newer one is left out. */
const LAST_YEAR = 2020;

/** OpenAlex subfields for the headings. The last, "Rapidly solved problems", mixes subjects. */
const SUBFIELDS: readonly [heading: RegExp, subfield: string][] = [
  [/Astronomy|Cosmology/, '3103'],
  [/Condensed/, '3104'],
  [/quantum/, '3107'],
  [/particle/, '3106'],
];
/** Those under the last heading that are not about space. */
const RAPID: Readonly<Record<string, string>> = {
  'Existence of time crystals': '3104',
  'Faster-than-light neutrino anomaly': '3106',
};
const ASTRONOMY = '3103';
/** Puzzles that a prize answered, which has the page. Read side by side by hand. */
const PRIZED: Readonly<Record<string, string>> = {
  'existence-of-gravitational-waves': 'nobel-physics:2017-941',
  'origin-of-mass-of-most-elementary-particles': 'nobel-physics:2013-887',
};

const fieldsSchema = z.object({ years: z.string().nullable(), section: z.string() });

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    let heading = '';
    const parts = wikiSection(item.body, SOLVED).matchAll(
      /<h3\b[^>]*>(.*?)<\/h3>|<li\b[^>]*>(.*?)<\/li>/gs,
    );
    return [...parts].flatMap(([, head, entry = '']) => {
      if (head !== undefined) {
        heading = htmlToText(head);
        return [];
      }
      // "Name (first year–last year): prose", or "Name: prose".
      const text = htmlToText(entry).replace(/^Perform an? l/, 'L');
      const [, name = '', years = null] =
        /^([^(:.]{5,70}?)(?: \(([^()]*\d{4}[^()]*)\))?:/.exec(text) ?? [];
      if (name === '') return [];
      const last = Number(/(\d{4})s?\D*$/.exec(years ?? '')?.[1] ?? 0);
      if (last > LAST_YEAR) return [];
      return [
        {
          native_id: slugify(name),
          url: wikiArticle(entry) ?? manifest.homeUrl,
          title: name,
          fields: { years, section: heading },
        },
      ];
    });
  },

  emit(record) {
    const { years, section } = fieldsSchema.parse(record.fields);
    const title = record.title ?? record.native_id;
    const subfield = SUBFIELDS.find(([heading]) => heading.test(section))?.[1];
    return listedFacts({
      key: `physics:${record.native_id}`,
      page: PRIZED[record.native_id],
      title,
      label: 'The puzzle',
      question: null,
      subfield: subfield ?? RAPID[title] ?? ASTRONOMY,
      tier: 'empirical',
      value: 'solved_unspecified',
      word: years ? `solved, ${years}` : 'solved',
      url: `${manifest.homeUrl}#${SOLVED}`,
      article: record.url,
    });
  },

  shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
  guards: { minRecords: 12, maxChangePct: 20, maxGonePct: 20 },
});

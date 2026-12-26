import { z } from 'zod';
import { defineAdapter } from './define.ts';
import { decodeEntities, stripTags } from './html.ts';
import { defineManifest } from './manifest.ts';
import type { Adapter } from './types.ts';
import { listedFacts } from './wikipedia.ts';

/** What the readers of the Nobel Prizes share. A prize honors work, and gets its own headline. */

export interface NobelEntry {
  readonly title: string;
  /** What the prize answered, in our own words. Left out where the rules for medicine hold. */
  readonly question?: string;
  /** A subfield of OpenAlex, or one of our own. */
  readonly subfield: string;
  /** Other subfields that would miss it. */
  readonly also?: readonly string[];
}

interface NobelOptions {
  /** The adapter's ID, which also starts the keys of its pages. Never change it. */
  readonly id: string;
  readonly name: string;
  /** The category in the API, and the folder of its pages on nobelprize.org. */
  readonly category: 'phy' | 'che' | 'med';
  readonly folder: string;
  /** By year and first laureate, such as `1972-66`. A prize that is missing gets no page. */
  readonly entries: Readonly<Record<string, NobelEntry>>;
  /** The last year that `entries` covers. A later discovery gets a page by itself. */
  readonly listedUntil: number;
  /** Where a later discovery goes. */
  readonly subfield: string;
  readonly minRecords: number;
}

const named = z.object({ en: z.string() });
const answerSchema = z.object({
  nobelPrizes: z.array(
    z.object({
      awardYear: z.string().regex(/^\d{4}$/),
      dateAwarded: z.iso.date().optional(),
      // Missing in the years without a prize.
      laureates: z
        .array(
          z.object({
            id: z.string(),
            knownName: named.optional(),
            orgName: named.optional(),
            motivation: named,
          }),
        )
        .default([]),
    }),
  ),
});

const fieldsSchema = z.object({
  laureates: z.array(z.string()),
  /** In the words of the prize, which its terms ask us not to change. */
  motivation: z.string(),
  on: z.string().nullable(),
  year: z.string(),
});

/** "for the discovery of high-energy neutrinos" in a year that the entries do not cover. */
const DISCOVERY = /\b(?:discovery|detection|observation) of (?:the |an? )?(.{8,100})$/;

/** A treatment never gets a page by itself: beside it, a prize would read as advice. */
const TREATMENT = /\b(?:therap|treat|drug|vaccin|cur(?:e|ative)\b|surg|medicin)/i;

function laterTitle(motivation: string): string | null {
  if (TREATMENT.test(motivation)) return null;
  const found = DISCOVERY.exec(motivation)?.[1];
  return found ? `${found[0]?.toUpperCase()}${found.slice(1)}` : null;
}

export function nobelAdapter(options: NobelOptions): Adapter {
  const { id: source, category, folder, entries, listedUntil } = options;
  const manifest = defineManifest({
    id: source,
    name: options.name,
    homeUrl: `https://www.nobelprize.org/prizes/${folder}/`,
    role: 'prize_body',
    kind: 'json-api',
    state: 'live',
    cadence: 'monthly',
    minIntervalMs: 3000,
    staleAfterHours: 24 * 70,
    upstream: null,
    tiers: ['empirical'],
    api: {
      baseUrl: 'https://api.nobelprize.org',
      path: '/2.1/nobelPrizes',
      query: { nobelPrizeCategory: category, limit: '1000' },
      paging: { style: 'none' },
    },
    license: { spdx: 'CC0-1.0', note: null, checkedAt: '2026-12-24' },
    access: {
      termsUrl:
        'https://www.nobelprize.org/about/terms-of-use-for-api-nobelprize-org-and-data-nobelprize-org/',
      robotsAllowed: true,
      checkedAt: '2026-12-24',
    },
    attribution: 'Nobel Prize Outreach, nobelprize.org',
    stores: ['title', 'laureates', 'motivation', 'on', 'year'],
  });

  const adapter: Adapter = defineAdapter({
    manifest,
    parserVersion: '2',

    parse(item) {
      const { nobelPrizes } = answerSchema.parse(JSON.parse(item.body));
      return nobelPrizes.flatMap(({ awardYear: year, dateAwarded, laureates }) => {
        // One prize can honor two pieces of work, and each has its own motivation.
        const works = new Set(laureates.map(({ motivation }) => motivation.en));
        return [...works].flatMap((words) => {
          const people = laureates.filter((each) => each.motivation.en === words);
          const id = `${year}-${people[0]?.id}`;
          const motivation = decodeEntities(stripTags(words)).replace(/\s+/g, ' ').trim();
          const isLater = Number(year) > listedUntil;
          const title = entries[id]?.title ?? (isLater ? laterTitle(motivation) : null);
          if (title === null) return [];
          return [
            {
              native_id: id,
              url: `https://www.nobelprize.org/prizes/${folder}/${year}/summary/`,
              title,
              fields: {
                laureates: people.flatMap((each) => each.knownName?.en ?? each.orgName?.en ?? []),
                motivation,
                on: dateAwarded ?? null,
                year,
              },
            },
          ];
        });
      });
    },

    emit(record) {
      const { laureates, motivation, on, year } = fieldsSchema.parse(record.fields);
      const entry = entries[record.native_id];
      return listedFacts({
        key: `${source}:${record.native_id}`,
        title: record.title ?? record.native_id,
        label: entry?.question ? 'The question' : 'The discovery',
        question: entry?.question ?? null,
        subfield: entry?.subfield ?? options.subfield,
        also: entry?.also,
        tier: 'empirical',
        value: 'awarded',
        word: motivation,
        url: record.url,
        article: record.url,
        on,
        facts: [
          { name: 'Prize year', value: year },
          { name: laureates.length === 1 ? 'Laureate' : 'Laureates', value: laureates.join(', ') },
        ],
      });
    },

    shapeOf: (item) => adapter.parse(item).map((record) => record.fields),
    guards: { minRecords: options.minRecords, maxChangePct: 20, maxGonePct: 5 },
  });
  return adapter;
}

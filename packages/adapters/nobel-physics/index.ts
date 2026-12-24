import { decodeEntities, defineAdapter, settledFacts } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { ENTRIES, LISTED_UNTIL } from './names.ts';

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

/** "for the discovery of high-energy neutrinos" in a year that names.ts does not cover. */
const DISCOVERY = /\b(?:discovery|detection|observation) of (?:the |an? )?(.{8,100})$/;

function titleOf(id: string, year: string, motivation: string): string | null {
  const known = ENTRIES[id]?.title;
  if (known !== undefined || Number(year) <= LISTED_UNTIL) return known ?? null;
  const found = DISCOVERY.exec(motivation)?.[1];
  return found ? `${found[0]?.toUpperCase()}${found.slice(1)}` : null;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { nobelPrizes } = answerSchema.parse(JSON.parse(item.body));
    return nobelPrizes.flatMap(({ awardYear: year, dateAwarded, laureates }) => {
      // One prize can honor two pieces of work, and each has its own motivation.
      const works = new Set(laureates.map(({ motivation }) => motivation.en));
      return [...works].flatMap((words) => {
        const people = laureates.filter((each) => each.motivation.en === words);
        const id = `${year}-${people[0]?.id}`;
        const motivation = decodeEntities(words).replace(/\s+/g, ' ').trim();
        const title = titleOf(id, year, motivation);
        if (title === null) return [];
        return [
          {
            native_id: id,
            url: `https://www.nobelprize.org/prizes/physics/${year}/summary/`,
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
    const entry = ENTRIES[record.native_id];
    return settledFacts({
      key: `nobel-physics:${record.native_id}`,
      title: record.title ?? record.native_id,
      label: 'The question',
      question: entry?.question ?? null,
      subfield: entry?.subfield ?? 'own:general-physics',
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
  guards: { minRecords: 90, maxChangePct: 20, maxGonePct: 5 },
});

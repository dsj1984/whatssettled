import {
  carcinogenFacts,
  defineAdapter,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const substanceSchema = z.strictObject({
  title: z.string().endsWith('?'),
  name: z.string().min(1),
  url: z.httpUrl(),
  updated: z.iso.date().nullable(),
  /** The year of the EPA's rules for such ratings. Only the newest rating of a substance is kept. */
  guideline: z.int(),
  ratings: z
    .array(
      z.strictObject({
        /** How people take it in, where the rating is for one way only. */
        route: z.string().nullable(),
        rating: z.string().min(1),
      }),
    )
    .min(1),
});
const listSchema = z.strictObject({
  /** The month of the EPA's file. */
  export: z.string(),
  substances: z.record(z.string(), substanceSchema),
});
const fieldsSchema = substanceSchema.omit({ title: true, url: true });

/** The words changed with each edition of the rules: 1986, 1996, 1999 and 2005. */
const RATINGS = {
  'A (Human carcinogen)': 'confirmed',
  'Carcinogenic to humans': 'confirmed',
  'B1 (Probable human carcinogen - based on limited evidence of carcinogenicity in humans)':
    'candidate',
  'B2 (Probable human carcinogen - based on sufficient evidence of carcinogenicity in animals)':
    'candidate',
  'Known/likely human carcinogen': 'candidate',
  'Likely to be carcinogenic to humans': 'candidate',
  'C (Possible human carcinogen)': 'candidate',
  'Suggestive evidence of carcinogenic potential': 'candidate',
  'Suggestive evidence of carcinogenicity, but not sufficient to assess human carcinogenic potential':
    'candidate',
  'D (Not classifiable as to human carcinogenicity)': 'stated_open',
  'Inadequate information to assess carcinogenic potential': 'stated_open',
  'Data are inadequate for an assessment of human carcinogenic potential': 'stated_open',
  'Carcinogenic potential cannot be determined': 'stated_open',
  'E (Evidence of non-carcinogenicity for humans)': 'refuted',
  'Not likely to be carcinogenic to humans': 'refuted',
} as const;
/** The question is whether it can cause cancer, so the way that is most of a danger decides. */
const ORDER = ['confirmed', 'candidate', 'stated_open', 'refuted'] as const;

const listOf = (item: RawItem) => listSchema.parse(JSON.parse(item.body));

/** What causes cancer in people, by the EPA's reviews of single chemicals. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    Object.entries(listOf(item).substances).map(([id, { title, url, ...fields }]) => ({
      native_id: id,
      url,
      title,
      fields,
    })),

  emit(record) {
    const { name, updated, guideline, ratings } = fieldsSchema.parse(record.fields);
    const rank = ({ rating }: { rating: string }) => ORDER.indexOf(readStatus(RATINGS, rating));
    const [strongest] = ratings.toSorted((a, b) => rank(a) - rank(b));
    if (!strongest) throw new Error(`${record.native_id} has no rating`);
    return carcinogenFacts({
      substance: record.native_id,
      name,
      title: record.title ?? name,
      value: readStatus(RATINGS, strongest.rating),
      word: strongest.rating,
      url: record.url,
      on: updated,
      facts: [
        ...(/^[\d-]+$/.test(record.native_id)
          ? [{ name: 'CAS number', value: record.native_id }]
          : []),
        ...ratings.map(({ route, rating }) => ({
          name: route ? `EPA rating, ${route.toLowerCase()}` : 'EPA rating',
          value: rating,
        })),
        { name: 'By the EPA rules of', value: String(guideline) },
      ],
    });
  },

  shapeOf: (item) => [listOf(item)],
  guards: { minRecords: 250, maxChangePct: 10, maxGonePct: 5 },
});

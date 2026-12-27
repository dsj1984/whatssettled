import { z } from 'zod';
import { defineAdapter } from './define.ts';
import type { SourceManifest } from './manifest.ts';
import { readStatus } from './record.ts';
import type { Adapter, RawItem } from './types.ts';
import { listedFacts } from './wikipedia.ts';

/** What the clearinghouses share. Each rates programs by the studies of them that count. */

const ratingSchema = z.strictObject({
  /** Part of the key of a page, so it never changes. */
  id: z.string().regex(/^[\w-]+$/),
  url: z.url({ protocol: /^https$/ }),
  title: z.string().min(1),
  /** The rest is in the words of the source, but for a shorter name of a subject. */
  rating: z.string().min(1),
  subject: z.string().min(1),
  outcome: z.string().min(1).optional(),
  evidence: z.string().min(1).optional(),
  about: z.string().min(1).optional(),
  people: z.number().int().positive().optional(),
  /** Effects that the studies found: good, none and bad. */
  good: z.number().int().min(0).optional(),
  none: z.number().int().min(0).optional(),
  bad: z.number().int().min(0).optional(),
  helped: z.string().min(1).optional(),
});
const listSchema = z.array(ratingSchema);
const fieldsSchema = ratingSchema.omit({ id: true, url: true, title: true });

/** The name of each on a page, in this order. */
const FACTS = {
  rating: 'Rating',
  subject: 'Subject',
  outcome: 'Outcome',
  evidence: 'Evidence',
  about: 'What the source says',
  helped: 'What it improved',
  good: 'Good effects found',
  none: 'Results without an effect',
  bad: 'Bad effects found',
  people: 'People in the studies',
} as const satisfies Record<keyof z.infer<typeof fieldsSchema>, string>;

/** For the manifest: everything that a rating can hold. */
export const RATING_FIELDS = ['title', ...Object.keys(FACTS)];

const listOf = (item: RawItem) => listSchema.parse(JSON.parse(item.body));

export interface RatingSource extends Pick<Adapter, 'guards' | 'parserVersion'> {
  readonly manifest: SourceManifest;
  /** What the keys of its pages start with. */
  readonly keyPrefix: string;
  readonly subfield: string;
  /** What each word of the source says about "does it work?". */
  readonly ratings: Readonly<
    Record<
      string,
      'confirmed' | 'candidate' | 'mixed' | 'not_replicated' | 'unlikely' | 'inconclusive'
    >
  >;
}

/** An adapter for ratings copied into this repository, as one list. */
export function defineRatingAdapter({ keyPrefix, subfield, ratings, ...source }: RatingSource) {
  return defineAdapter({
    ...source,

    parse: (item) =>
      listOf(item).map(({ id, url, title, ...fields }) => ({ native_id: id, url, title, fields })),

    emit(record) {
      const fields = fieldsSchema.parse(record.fields);
      return listedFacts({
        key: `${keyPrefix}:${record.native_id}`,
        title: record.title ?? '',
        label: 'The question',
        question: null,
        subfield,
        tier: 'empirical',
        value: readStatus(ratings, fields.rating),
        word: fields.rating,
        url: record.url,
        article: record.url,
        facts: Object.entries(FACTS).flatMap(([field, name]) => {
          const value = fields[field as keyof typeof FACTS];
          return value === undefined ? [] : [{ name, value: value.toLocaleString('en-US') }];
        }),
      });
    },

    shapeOf: listOf,
  });
}

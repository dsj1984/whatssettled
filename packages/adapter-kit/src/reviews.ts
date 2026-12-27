import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { defineAdapter } from './define.ts';
import type { SourceManifest } from './manifest.ts';
import type { Adapter, RawItem } from './types.ts';
import { listedFacts } from './wikipedia.ts';

/** What the readers of reviews share. A review pools the studies of others and says what they show. */

const resultSchema = z.strictObject({
  /** What was tested, as a question in our words. */
  title: z.string().endsWith('?'),
  topic: z.string().min(1),
  /** Keys of pages that asked the same and are gone. Their addresses lead to this one. */
  replaces: z.array(z.string().min(1)).optional(),
  /** Where the page stands, for a source whose reviews are about more than one subject. */
  subfield: z
    .string()
    .regex(/^(?:\d{4}|own:[a-z-]+|msc:\d{2})$/)
    .optional(),
  /** How the audit's rules read the finding. A probable effect is rated, and not confirmed. */
  result: z.enum([
    // The first two are for a class of mathematics, where a proof decides.
    'proved',
    'disproved',
    'confirmed',
    'candidate',
    'mixed',
    // The review itself says that there is no effect, or next to none.
    'not_replicated',
    'unlikely',
    // It only found no clear effect, which does not rule one out.
    'inconclusive',
    'stated_open',
    'assessed_medium',
  ]),
  /** The words of the finding that decide it. */
  word: z.string().min(1),
  /** The sentence of the review. Square brackets are ours. */
  finding: z.string().min(1),
  /** The kind of effect and its average, with the numbers as the review prints them. */
  effect: z.string().min(1).optional(),
  trials: z.number().int().positive().optional(),
  studies: z.number().int().positive().optional(),
  participants: z.number().int().positive().optional(),
  /** The study that decided it, for a review that goes by single studies. */
  trial: z.string().min(1).optional(),
  /** How sure the review is, where it grades that. */
  certainty: z.enum(['high', 'moderate', 'very low']).optional(),
  /** I², the share of the differences between trials that chance does not explain, in percent. */
  spread: z.number().int().min(0).max(100).optional(),
});

const reviewSchema = z.strictObject({
  doi: z.string().startsWith('10.'),
  published: z.iso.date(),
  title: z.string().min(1),
  authors: z.string().min(1),
  /** By the number of the analysis, or a name where it has none. Part of the key of a page. */
  results: z.record(z.string().regex(/^[\w.-]+$/), resultSchema),
});

const fieldsSchema = resultSchema.omit({ title: true }).extend({
  authors: z.string(),
  doi: z.string(),
  published: z.string(),
  review: z.string(),
});

const reviewOf = (item: RawItem) => reviewSchema.parse(JSON.parse(item.body));

/** The name of the file, which is part of the key of a page. */
function idOf(name: string): string {
  const [, id] = /([\w-]+)\.json$/.exec(name) ?? [];
  if (!id) throw new Error(`${name} does not start with the name of a review`);
  return id;
}

const fact = (name: string, value: string | number | undefined) =>
  value === undefined ? [] : [{ name, value: value.toLocaleString('en-US') }];

export interface ReviewSource extends Pick<Adapter, 'guards' | 'parserVersion'> {
  readonly manifest: SourceManifest;
  /** What the keys of its pages start with. */
  readonly keyPrefix: string;
  /** Where a page stands when its result does not say. */
  readonly subfield: string | null;
  /** What a page calls its source. Not every paper pools the studies of others. */
  readonly calledPaper?: true;
}

/** An adapter for reviews copied into this repository, one file each. Only their own verdicts are read. */
export function defineReviewAdapter({
  keyPrefix,
  subfield: usual,
  calledPaper,
  ...source
}: ReviewSource) {
  const kind = calledPaper ? 'paper' : 'review';
  return defineAdapter({
    ...source,

    parse(item) {
      const id = idOf(item.name);
      const { results, title: review, ...about } = reviewOf(item);
      return Object.entries(results).map(([place, { title, ...result }]) => ({
        native_id: `${id}-${place}`,
        url: `https://doi.org/${about.doi}`,
        title,
        fields: { ...about, ...result, review },
      }));
    },

    emit(record) {
      const result = fieldsSchema.parse(record.fields);
      const subfield = result.subfield ?? usual;
      if (!subfield) throw new Error(`${record.native_id} has no subfield`);
      return listedFacts({
        key: `${keyPrefix}:${record.native_id}`,
        replaces: result.replaces,
        title: record.title ?? '',
        label: 'The question',
        question: null,
        subfield,
        tier: subfield.startsWith('msc:') ? 'formal' : 'empirical',
        value: result.result,
        word: result.word,
        url: record.url,
        article: record.url,
        on: result.published,
        saidBy: { id: `authors-of-${slugify(result.doi)}`, name: result.authors, kind: 'team' },
        facts: [
          { name: 'Subject', value: result.topic },
          ...fact(`What the ${kind} says`, result.finding),
          ...fact('The trial', result.trial),
          ...fact('Average effect', result.effect),
          ...fact('Experiments compared', result.trials),
          ...fact('Studies compared', result.studies),
          ...fact('People in them', result.participants),
          ...fact(`Certainty, as the ${kind} grades it`, result.certainty),
          ...fact(
            'Difference between experiments that chance does not explain',
            result.spread === undefined ? undefined : `${result.spread}%`,
          ),
          { name: calledPaper ? 'Paper' : 'Review', value: result.review, url: record.url },
        ],
      });
    },

    shapeOf: (item) => [reviewOf(item)],
  });
}

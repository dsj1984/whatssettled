import { defineAdapter, listedFacts, type RawItem } from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const resultSchema = z.strictObject({
  /** What was tested, as a question in our words. */
  title: z.string().endsWith('?'),
  topic: z.string().min(1),
  /** How the audit's rules read the finding. */
  result: z.enum(['confirmed', 'mixed', 'not_replicated', 'stated_open']),
  /** The words of the finding that decide it. */
  word: z.string().min(1),
  /** The sentence of the review. Square brackets are ours. */
  finding: z.string().min(1),
  /** The kind of effect and its average, with the numbers as the review prints them. */
  effect: z.string().min(1).optional(),
  trials: z.number().int().positive().optional(),
  participants: z.number().int().positive().optional(),
  /** How sure the review is, where it grades that. */
  certainty: z.enum(['high', 'very low']).optional(),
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

/**
 * Ways of doing research that were themselves tested in experiments: how papers are reviewed,
 * how people are asked to join a trial or to answer a questionnaire. Each review pools the
 * trials of others, and only its own verdicts are read.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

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
    return listedFacts({
      key: `research-method:${record.native_id}`,
      title: record.title ?? '',
      label: 'The question',
      question: null,
      subfield: 'own:research-on-research',
      tier: 'empirical',
      value: result.result,
      word: result.word,
      url: record.url,
      article: record.url,
      on: result.published,
      saidBy: { id: `authors-of-${slugify(result.doi)}`, name: result.authors, kind: 'team' },
      facts: [
        { name: 'Subject', value: result.topic },
        ...fact('What the review says', result.finding),
        ...fact('Average effect', result.effect),
        ...fact('Experiments compared', result.trials),
        ...fact('People in them', result.participants),
        ...fact('Certainty, as the review grades it', result.certainty),
        ...fact(
          'Difference between experiments that chance does not explain',
          result.spread === undefined ? undefined : `${result.spread}%`,
        ),
        { name: 'Review', value: result.review, url: record.url },
      ],
    });
  },

  shapeOf: (item) => [reviewOf(item)],
  guards: { minRecords: 40, maxChangePct: 10, maxGonePct: 5 },
});

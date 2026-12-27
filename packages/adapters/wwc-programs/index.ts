import { defineAdapter, listedFacts, readStatus } from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const ratingSchema = z.strictObject({
  /** The number of the program at the Clearinghouse. */
  id: z.number().int().positive(),
  title: z.string().min(1),
  program: z.string().min(1),
  /** The next three are in the words of the Clearinghouse. */
  review: z.string().min(1),
  outcome: z.string().min(1),
  rating: z.string().min(1),
  studies: z.number().int().positive(),
  students: z.number().int().positive(),
});
const fieldsSchema = ratingSchema.omit({ id: true, title: true });
const listSchema = z.array(ratingSchema);

/**
 * The question is whether a program improves something. "Potentially positive" often rests on
 * one study. A negative effect says that it does not improve it.
 */
const RATINGS = {
  'Positive Effects': 'confirmed',
  'Potentially Positive Effects': 'candidate',
  'Mixed Effects': 'mixed',
  // No study found a clear effect, good or bad.
  'No Discernible Effects': 'inconclusive',
  'Potentially Negative Effects': 'not_replicated',
  'Negative Effects': 'not_replicated',
} as const;

/** What a program for schools or colleges does for its students, as the Clearinghouse rates it. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  parse: (item) =>
    listSchema.parse(JSON.parse(item.body)).map(({ id, title, ...fields }) => ({
      native_id: `${id}-${slugify(fields.review)}-${slugify(fields.outcome)}`,
      url: `https://ies.ed.gov/ncee/wwc/intervention/${id}`,
      title,
      fields,
    })),

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { program, review, outcome, rating, studies, students } = fields;
    return listedFacts({
      key: `wwc-program:${record.native_id}`,
      title: record.title ?? program,
      label: 'The question',
      question: `Do studies show that a program improves this? Program: “${program}”. Outcome: “${outcome}”.`,
      subfield: '3304',
      tier: 'empirical',
      value: readStatus(RATINGS, rating),
      word: rating,
      url: record.url,
      article: record.url,
      facts: [
        { name: 'Rating', value: rating },
        { name: 'Subject', value: review },
        { name: 'Studies that count', value: String(studies) },
        { name: 'People in them', value: students.toLocaleString('en-US') },
      ],
    });
  },

  shapeOf: (item) => listSchema.parse(JSON.parse(item.body)),
  guards: { minRecords: 450, maxChangePct: 10, maxGonePct: 5 },
});

import { defineAdapter, liverHarmFacts, type RawItem, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const drugSchema = z.strictObject({
  title: z.string().endsWith('?'),
  name: z.string().min(1),
  /** The likelihood score. `[HD]` stands for harm from high amounts only. */
  category: z.string().min(1),
  /** The part of medicine and what it is for, such as "Antimicrobial" and "Antifungal". */
  group: z.string(),
  use: z.string(),
  /** Its chapter. Some drugs share one with their class, and link to the book. */
  chapter: z
    .string()
    .regex(/^NBK\d+$/)
    .optional(),
});
const listSchema = z.strictObject({
  published: z.iso.date(),
  drugs: z.record(z.string(), drugSchema),
});
const fieldsSchema = drugSchema.omit({ title: true, chapter: true }).extend({
  published: z.iso.date(),
  // Records of the first version do not have these.
  group: z.string().default(''),
  use: z.string().default(''),
});

const CATEGORIES = {
  A: 'confirmed',
  B: 'confirmed',
  C: 'candidate',
  D: 'candidate',
  // Unlikely is not ruled out.
  E: 'unlikely',
  'E*': 'stated_open',
  X: 'stated_open',
} as const;

/** What the letters stand for, https://www.ncbi.nlm.nih.gov/books/NBK548392/ */
const MEANING: Readonly<Record<string, string>> = {
  A: 'well known cause',
  B: 'likely cause',
  C: 'probable rare cause',
  D: 'possible rare cause',
  E: 'unlikely cause',
  'E*': 'unproven but suspected cause',
  X: 'unknown',
};

const listOf = (item: RawItem) => listSchema.parse(JSON.parse(item.body));

/**
 * How likely a drug or herb is to harm the liver, by the National Institutes of Health. Copied are
 * the ones that the FDA rates too, and those that LiverTox calls a known or likely cause.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '3',

  parse(item) {
    const { published, drugs } = listOf(item);
    return Object.entries(drugs).map(([id, { title, chapter, ...drug }]) => ({
      native_id: id,
      url: chapter ? `https://www.ncbi.nlm.nih.gov/books/${chapter}/` : manifest.homeUrl,
      title,
      fields: { ...drug, published },
    }));
  },

  emit(record) {
    const { name, category, published } = fieldsSchema.parse(record.fields);
    const letter = category.replace('[HD]', '');
    const word = `${MEANING[letter]}${letter === category ? '' : ' in high amounts'}`;
    return liverHarmFacts({
      drug: record.native_id,
      name,
      title: record.title ?? name,
      value: readStatus(CATEGORIES, letter),
      word,
      url: record.url,
      facts: [
        { name: 'Category in LiverTox', value: `${letter}: ${word}` },
        // The day of the list. A chapter has a date of its own.
        { name: 'Category as of', value: published },
      ],
    });
  },

  shapeOf: (item) => [listOf(item)],
  guards: { minRecords: 1000, maxChangePct: 10, maxGonePct: 5 },
});

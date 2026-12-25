import { defineAdapter, listedFacts, type RawItem, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const year = z.string().regex(/^\d{4}$/);

const listSchema = z.strictObject({
  /** The agency that gives the answers. */
  by: z.strictObject({ id: z.string().min(1), name: z.string().min(1) }),
  list: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  topic: z.string().min(1),
  /** The year of the answers, or null where the list does not say. */
  decided: year.nullable(),
  subfield: z.string().regex(/^\d{4}$/),
  /** By a name that is part of the key of a page. Never rename them. */
  answers: z.record(
    z.string().regex(/^[a-z\d-]+$/),
    z.strictObject({
      title: z.string().endsWith('?'),
      verdict: z.string(),
      /** The part of the answer that settles it, word for word. */
      word: z.string().min(1),
      /** What the list calls the entry, where that is not a question. */
      entry: z.string().min(1).optional(),
      /** The finding of a test, or the goal of a prize. */
      quote: z.string().min(1).optional(),
      url: z.url({ protocol: /^https$/ }).optional(),
      topic: z.string().min(1).optional(),
      decided: year.optional(),
      subfield: z.string().optional(),
    }),
  ),
});

const fieldsSchema = z.object({
  agency: z.string(),
  agency_id: z.string(),
  decided: z.string().nullable(),
  entry: z.string().nullable(),
  list: z.string(),
  quote: z.string().nullable(),
  subfield: z.string(),
  topic: z.string(),
  verdict: z.string(),
  word: z.string(),
});

/** A test found what was asked, or only in part. A ruling or a prize settles a question. */
const VERDICTS = { found: 'confirmed', mixed: 'mixed', settled: 'solved_unspecified' } as const;

const listOf = (item: RawItem) => listSchema.parse(JSON.parse(item.body));

/** Engineering questions that agencies of the United States settled by a test, a ruling or a prize. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    const { by, url, answers, ...shared } = listOf(item);
    return Object.entries(answers).map(([name, { title, url: page, ...answer }]) => ({
      native_id: `${by.id}-${name}`,
      url: page ?? url,
      title,
      fields: {
        entry: null,
        quote: null,
        ...shared,
        ...answer,
        agency: by.name,
        agency_id: by.id,
      },
    }));
  },

  emit(record) {
    const { agency, agency_id, decided, entry, list, quote, subfield, topic, verdict, word } =
      fieldsSchema.parse(record.fields);
    return listedFacts({
      key: `engineering-answer:${record.native_id}`,
      title: record.title ?? '',
      label: 'The question',
      question: null,
      subfield,
      tier: 'empirical',
      value: readStatus(VERDICTS, verdict),
      word,
      url: record.url,
      article: record.url,
      on: decided,
      saidBy: { id: agency_id, name: agency, kind: 'organization' },
      facts: [
        { name: 'Subject', value: topic },
        ...(entry ? [{ name: 'Entry', value: entry }] : []),
        ...(quote ? [{ name: 'In its words', value: quote }] : []),
        { name: 'Listed in', value: list, url: record.url },
      ],
    });
  },

  shapeOf: (item) => [listOf(item)],
  guards: { minRecords: 130, maxChangePct: 10, maxGonePct: 5 },
});

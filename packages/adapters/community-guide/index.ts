import { defineAdapter, listedFacts, readStatus } from '@whatssettled/adapter-kit';
import { shortHash, slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const LIST =
  'https://thecommunityguide.cdc.gov/media/pdf/cpstf-finding-lists/CPSTF-All-Findings-508.pdf';

const findingSchema = z.strictObject({
  /** The headings of the list above it, and its name there. */
  title: z.string().min(1),
  topic: z.string().min(1),
  subfield: z.string().regex(/^\d{4}$/),
  finding: z.string().min(1),
  month: z.string().regex(/^\d{4}-\d{2}$/),
});
const fieldsSchema = findingSchema.omit({ title: true });
const listSchema = z.array(findingSchema);

/** The question is whether something works. "Recommended against" says that it does not, or harms. */
const FINDINGS = {
  'Recommended (strong)': 'confirmed',
  'Recommended (sufficient)': 'confirmed',
  'Insufficient Evidence': 'stated_open',
  'Recommended Against': 'not_replicated',
  'Recommended Against (strong)': 'not_replicated',
} as const;

const month = (date: string) =>
  new Date(`${date}-01T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** What improves the health of a community, by the task force that the CDC supports. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    listSchema.parse(JSON.parse(item.body)).map(({ title, ...fields }) => ({
      // The hash keeps apart long names that begin alike.
      native_id: `${slugify(title).slice(0, 60)}-${shortHash(title).slice(0, 8)}`,
      url: LIST,
      title,
      fields,
    })),

  emit(record) {
    const { topic, subfield, finding, month: decided } = fieldsSchema.parse(record.fields);
    const title = record.title ?? topic;
    return listedFacts({
      key: `community-guide:${record.native_id}`,
      title,
      label: 'The question',
      question: `Do studies show that this works? “${title}”`,
      subfield,
      tier: 'empirical',
      value: readStatus(FINDINGS, finding),
      word: finding,
      url: record.url,
      article: record.url,
      on: decided.slice(0, 4),
      facts: [
        { name: 'Subject', value: topic },
        { name: 'Finding', value: finding },
        { name: 'Decided', value: month(decided) },
      ],
    });
  },

  shapeOf: (item) => listSchema.parse(JSON.parse(item.body)),
  guards: { minRecords: 200, maxChangePct: 10, maxGonePct: 5 },
});

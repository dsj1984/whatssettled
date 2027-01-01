import { defineAdapter, listedFacts } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest, REPORT } from './manifest.ts';

const fieldsShape = { subfield: z.enum(['1306', '2730']) };
const fieldsSchema = z.object(fieldsShape);
const entrySchema = z.strictObject({
  ...fieldsShape,
  /** The call for research with its last wording, and its number there. Never change it. */
  place: z.string().regex(/^20\d{2}-[A-E]?\d{1,2}$/),
  question: z.string().endsWith('?'),
});

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return z
      .array(entrySchema)
      .parse(JSON.parse(item.body))
      .map(({ place, question, subfield }) => ({
        native_id: place.toLowerCase(),
        url: REPORT,
        title: question,
        fields: { subfield },
      }));
  },

  emit(record) {
    const { subfield } = fieldsSchema.parse(record.fields);
    return listedFacts({
      key: `cancer-question:${record.native_id}`,
      title: record.title ?? '',
      label: 'The question',
      question: null,
      subfield,
      tier: 'empirical',
      value: 'stated_open',
      word: 'provocative question',
      url: record.url,
      article: record.url,
      // The report gives the year of each call, and no day.
      on: null,
      facts: [
        {
          name: 'Asked by',
          value: `National Cancer Institute, ${record.native_id.slice(0, 4)}`,
          url: record.url,
        },
      ],
    });
  },

  shapeOf: (item) => adapter.parse(item).map(({ fields }) => fields),

  guards: { minRecords: 30, maxChangePct: 10, maxGonePct: 5 },
});

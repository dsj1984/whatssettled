import { defineAdapter, materialFacts, parseCsv, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const fieldsSchema = z.object({
  formula: z.string(),
  high: z.string(),
  low: z.string(),
  measured: z.string(),
  outcome: z.string(),
});

/**
 * X-rays showed that "in general, the predicted structures did not form". So a sample that
 * superconducts is only half of what was predicted.
 */
const OUTCOMES = {
  superconducts: {
    result: 'mixed',
    words:
      'showed evidence for superconductivity above 4.2 K … in general, the predicted structures did not form',
  },
  'not seen': {
    result: 'not_replicated',
    words: 'no evidence for superconductivity was detected above 4.2 K',
  },
} as const;

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    parseCsv(item.body).map((row) => ({
      native_id: row.formula ?? '',
      url: manifest.homeUrl,
      title: null,
      fields: fieldsSchema.parse(row),
    })),

  emit(record) {
    const { formula, high, low, measured, outcome } = fieldsSchema.parse(record.fields);
    return materialFacts(record, {
      key: `arxiv-2509.25186:${formula}`,
      formula,
      prediction:
        'with the crystal structure that an AI model designed for it, and then carries electricity without resistance when it is very cold',
      facts: [
        { name: 'Predicted by', value: 'An AI model, then calculations of its physics' },
        { name: 'Should lose its resistance below', value: `${low} to ${high} kelvin` },
        {
          name: 'Lost its resistance below',
          value: measured ? `${measured} kelvin` : 'Not seen above 4.2 kelvin',
        },
        { name: 'How it was tried', value: 'Arc melting' },
      ],
      opens: true,
      ...readStatus(OUTCOMES, outcome),
      on: '2025-09-29',
      license: 'CC-BY-4.0',
    });
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 18, maxChangePct: 5, maxGonePct: 5 },
});

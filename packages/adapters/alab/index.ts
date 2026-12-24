import { defineAdapter, materialFacts, parseCsv, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const fieldsSchema = z.object({ entry: z.string(), formula: z.string(), outcome: z.string() });

/** The four words of Figure 2, with a fifth for two compounds that the text says a person got. */
const OUTCOMES = {
  success: { result: 'confirmed', words: 'Success' },
  failed: { result: 'not_replicated', words: 'Failed' },
  inconclusive: { result: 'candidate', words: 'Inconclusive from X-ray diffraction' },
  'made with human help': {
    result: 'confirmed',
    words:
      'Failed in the robot laboratory, then obtained as a pure phase after people changed the steps',
  },
} as const;

/** The day of the correction, after which the paper counts 36 successes. */
const CORRECTED_ON = '2026-01-19';

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    parseCsv(item.body).map((row) => ({
      native_id: row.entry ?? '',
      url: manifest.homeUrl,
      title: null,
      fields: fieldsSchema.parse(row),
    })),

  emit(record) {
    const { entry, formula, outcome } = fieldsSchema.parse(record.fields);
    return materialFacts(record, {
      key: entry,
      formula,
      prediction: `with the crystal structure that the Materials Project predicted for it (entry ${entry})`,
      facts: [{ name: 'Predicted by', value: `Materials Project, entry ${entry}` }],
      opens: true,
      ...readStatus(OUTCOMES, outcome),
      on: CORRECTED_ON,
      license: 'CC-BY-4.0',
    });
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 57, maxChangePct: 5, maxGonePct: 5 },
});

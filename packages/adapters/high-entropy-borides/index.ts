import {
  defineAdapter,
  materialFacts,
  metalsIn,
  mixedMetalCompound,
  parseCsv,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const fieldsSchema = z.object({ efa: z.string(), metals: z.string(), outcome: z.string() });

/** In the words of the paper. It tried three of its 126 compounds, and one was known. */
const OUTCOMES = {
  'made before': {
    result: 'confirmed',
    words: 'has been synthesized as a single-phase HEB in earlier work',
  },
  // The pattern fits a uniform crystal, and the paper does not go so far as to say that it is one.
  'nearly uniform': {
    result: 'candidate',
    words:
      'exhibits fewer and sharper diffraction peaks, consistent with a greater propensity for single-phase formation',
  },
  'weak extra peaks': { result: 'mixed', words: 'shows several additional weak peaks' },
  'secondary phases': {
    result: 'not_replicated',
    words: 'exhibits multiple extra peaks indicative of secondary phases',
  },
  'not tried': { result: 'candidate', words: 'high-entropy borides studied' },
} as const;

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    parseCsv(item.body).map((row) => ({
      native_id: row.metals ?? '',
      url: manifest.homeUrl,
      title: null,
      fields: fieldsSchema.parse(row),
    })),

  emit(record) {
    const { efa, metals, outcome } = fieldsSchema.parse(record.fields);
    const compound = mixedMetalCompound('boride', metalsIn(metals));
    return materialFacts(record, {
      ...compound,
      facts: [
        ...compound.facts,
        { name: 'Calculated tendency to mix, from 59 (low) to 295 (high)', value: efa },
      ],
      opens: true,
      ...readStatus(OUTCOMES, outcome),
      on: '2026-06-29',
      license: 'CC-BY-4.0',
    });
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 126, maxChangePct: 5, maxGonePct: 5 },
});

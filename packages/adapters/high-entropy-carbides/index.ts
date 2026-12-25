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

const fieldsSchema = z.object({ efa: z.string(), formula: z.string(), outcome: z.string() });

/** In the words of the paper, which calls all 56 candidates and tried nine of them. */
const OUTCOMES = {
  'single-phase': { result: 'confirmed', words: 'single-phase formed' },
  'multi-phase': { result: 'not_replicated', words: 'multi-phase formed in experiment' },
  'not tried': { result: 'candidate', words: 'candidates' },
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
    const { efa, formula, outcome } = fieldsSchema.parse(record.fields);
    const compound = mixedMetalCompound('carbide', metalsIn(formula.replace(/C5$/, '')));
    return materialFacts(record, {
      ...compound,
      facts: [
        ...compound.facts,
        { name: 'Calculated tendency to mix, from 37 (low) to 125 (high)', value: efa },
      ],
      opens: true,
      ...readStatus(OUTCOMES, outcome),
      on: '2018-11-26',
      license: 'CC-BY-4.0',
    });
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 56, maxChangePct: 5, maxGonePct: 5 },
});

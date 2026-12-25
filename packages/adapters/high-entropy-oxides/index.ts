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

const fieldsSchema = z.object({
  combustion: z.string(),
  metals: z.string(),
  solid_state: z.string(),
  structure: z.string(),
});

/** The words of the table, from best to worst. The paper made each compound in up to two ways. */
const OUTCOMES = {
  'Phase pure HEO': 'confirmed',
  // One crystal, in which each metal keeps to its own places.
  'Ordered phase': 'mixed',
  'Mixture of phases': 'not_replicated',
  'Redox reaction': 'not_replicated',
  'Not attempted': null,
} as const;
const BEST_FIRST = ['confirmed', 'mixed', 'not_replicated'] as const;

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
    const { combustion, metals, solid_state, structure } = fieldsSchema.parse(record.fields);
    const trials = [solid_state, combustion].map((words) => ({
      words,
      result: readStatus(OUTCOMES, words),
    }));
    // One way that works shows that the compound can be made.
    const result = BEST_FIRST.find((value) => trials.some((trial) => trial.result === value));
    const words = trials.find((trial) => trial.result === result)?.words;
    if (!result || !words) throw new Error(`Nobody tried to make ${metals}`);
    const compound = mixedMetalCompound('oxide', metalsIn(metals));
    return materialFacts(record, {
      ...compound,
      facts: [
        ...compound.facts,
        { name: 'Predicted crystal structure', value: structure },
        { name: 'Made from mixed powders', value: solid_state },
        { name: 'Made by burning a solution', value: combustion },
      ],
      opens: true,
      result,
      words,
      on: '2026-08-20',
      license: 'CC-BY-4.0',
    });
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 16, maxChangePct: 5, maxGonePct: 5 },
});

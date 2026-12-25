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
  deed: z.string(),
  kind: z.enum(['carbide', 'carbonitride', 'boride']),
  metals: z.string(),
  outcome: z.string(),
  tried: z.string(),
});

/** The three marks of the table, in the words of its note. */
const OUTCOMES = {
  'single-phase': { result: 'confirmed', words: 'single-phase' },
  'multi-phase': { result: 'not_replicated', words: 'multiphase forming systems' },
  'mixed reports': { result: 'mixed', words: 'mixed reports' },
} as const;

/** Whose trial the table goes by. */
const TRIED = {
  'this paper': 'By the authors of the paper',
  'earlier papers': 'By others, in papers that this one lists',
} as const;

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    parseCsv(item.body).map((row) => ({
      native_id: `${row.kind}-${row.metals}`,
      url: manifest.homeUrl,
      title: null,
      fields: fieldsSchema.parse(row),
    })),

  emit(record) {
    const { deed, kind, metals, outcome, tried } = fieldsSchema.parse(record.fields);
    const compound = mixedMetalCompound(kind, metalsIn(metals));
    return materialFacts(record, {
      ...compound,
      facts: [
        ...compound.facts,
        { name: 'Who tried to make it', value: readStatus(TRIED, tried) },
        { name: 'Calculated score of how well it should mix (DEED)', value: deed },
      ],
      opens: true,
      ...readStatus(OUTCOMES, outcome),
      on: '2024-01-03',
      license: 'CC-BY-4.0',
    });
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 64, maxChangePct: 5, maxGonePct: 5 },
});

import { defineAdapter, materialFacts, parseCsv, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const fieldsSchema = z.object({
  comment: z.string(),
  database: z.string(),
  formed: z.string(),
  formula: z.string(),
});

const FORMED = {
  yes: { result: 'confirmed', words: 'Target formed' },
  polymorph: { result: 'mixed', words: 'The formula formed, with another structure' },
  no: { result: 'not_replicated', words: 'Target not formed' },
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
    const { comment, database, formed, formula } = fieldsSchema.parse(record.fields);
    const { result, words } = readStatus(FORMED, formed);
    return materialFacts(record, {
      key: `arxiv-2511.01790:${formula}`,
      formula,
      prediction: `with the crystal structure that the ${database} database predicted for it`,
      facts: [
        { name: 'Predicted by', value: database },
        { name: 'How it was tried', value: 'Heating mixed powders in a furnace' },
      ],
      opens: true,
      result,
      words: comment ? `${words}. ${comment}` : words,
      on: '2025-11-03',
      license: 'CC-BY-4.0',
    });
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 16, maxChangePct: 5, maxGonePct: 5 },
});

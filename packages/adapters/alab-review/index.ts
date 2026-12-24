import { defineAdapter, materialFacts, parseCsv, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const fieldsSchema = z.object({ entry: z.string(), errors: z.string(), formula: z.string() });

/** The errors as the caption of Table I puts them. */
const ERRORS = {
  '1': 'a very poor fit, such that the fitted model is meaningless',
  '2': 'a different CIF has been used for refinement compared with that in the paper and in the Materials Project',
  '3': 'the predicted structure has ordered cations but there is no evidence for order, and a known disordered version of the compound exists',
  '4': 'the compound is correctly identified but is already reported',
} as const;
const KNOWN_BEFORE = '4';
/** Said of the one compound without an error. */
const NO_ERROR = 'seems to have been convincingly synthesized based on the provided PXRD data';

/**
 * The paper agrees that a compound without errors was made. One that was known before
 * can be made too, whatever is wrong with the pattern.
 */
function verdictOn(errors: readonly string[]) {
  if (errors.length === 0) return { result: 'confirmed', words: NO_ERROR } as const;
  const words = errors.map((error) => readStatus(ERRORS, error)).join(' … ');
  return { result: errors.includes(KNOWN_BEFORE) ? 'confirmed' : 'disputed', words } as const;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  // A compound without an entry was taken out of the A-Lab paper later, so it has no page.
  parse: (item) =>
    parseCsv(item.body)
      .filter((row) => row.entry !== '')
      .map((row) => ({
        native_id: row.entry ?? '',
        url: manifest.homeUrl,
        title: null,
        fields: fieldsSchema.parse(row),
      })),

  emit(record) {
    const { entry, errors, formula } = fieldsSchema.parse(record.fields);
    return materialFacts(record, {
      key: entry,
      formula,
      prediction: `with the crystal structure that the Materials Project predicted for it (entry ${entry})`,
      facts: [{ name: 'Predicted by', value: `Materials Project, entry ${entry}` }],
      opens: false,
      ...verdictOn(errors.split(' ').filter(Boolean)),
      on: '2024-03-07',
      license: 'CC-BY-4.0',
    });
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 35, maxChangePct: 5, maxGonePct: 5 },
});

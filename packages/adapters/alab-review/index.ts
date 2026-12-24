import { defineAdapter, materialFacts, parseCsv, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const fieldsSchema = z.object({ entry: z.string(), errors: z.string(), formula: z.string() });

/** The errors of Table I, shortened. */
const ERRORS = {
  '1': 'the fit to the X-ray pattern is very poor',
  '2': 'the structure fitted is not the one predicted',
  '3': 'there is no evidence for the predicted order of the atoms, and a disordered version was known',
  '4': 'correctly identified, but already reported before',
} as const;
const KNOWN_BEFORE = '4';

/**
 * The paper agrees that a compound without errors was made. One that was known before
 * can be made too, whatever is wrong with the pattern.
 */
function verdictOn(errors: readonly string[]) {
  const reasons = errors.map((error) => readStatus(ERRORS, error)).join('; ');
  if (errors.length === 0) {
    return { result: 'confirmed', words: 'No error found in this result' } as const;
  }
  const words = `${reasons.charAt(0).toUpperCase()}${reasons.slice(1)}`;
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

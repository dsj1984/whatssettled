import { defineAdapter, materialFacts, parseCsv, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const fieldsSchema = z.object({
  formula: z.string(),
  group: z.string(),
  outcome: z.string(),
  symmetry: z.string(),
});

/** The groups in which the paper sorts its results. "On-hull" is the predicted structure. */
const GROUPS = {
  'On-hull structure': 'confirmed',
  'Above-hull polymorph': 'not_replicated',
  'Disordered parent of on-hull structure': 'not_replicated',
  'Other solid solution': 'not_replicated',
  'Multiphase, on-hull structure not formed': 'not_replicated',
  'On-hull structure did not form but structure(s) unresolved': 'not_replicated',
} as const;

/** The databases disagree about these, and what formed is the structure of another one than OQMD. */
const FORMED_AS_ANOTHER_DATABASE_SAID: readonly string[] = ['GdPt2Ge'];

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
    const { formula, group, outcome, symmetry } = fieldsSchema.parse(record.fields);
    const result = readStatus(GROUPS, group);
    return materialFacts(record, {
      key: `arxiv-2611.09671:${formula}`,
      formula,
      prediction: `with the crystal structure that the Open Quantum Materials Database predicted for it (space group ${symmetry})`,
      facts: [
        { name: 'Predicted by', value: 'Open Quantum Materials Database' },
        { name: 'Predicted symmetry', value: symmetry },
        { name: 'How it was tried', value: 'Arc melting' },
      ],
      opens: true,
      result: FORMED_AS_ANOTHER_DATABASE_SAID.includes(formula) ? 'mixed' : result,
      words: `${group}. ${outcome}`,
      on: '2026-11-09',
      license: 'CC-BY-4.0',
    });
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 34, maxChangePct: 5, maxGonePct: 5 },
});

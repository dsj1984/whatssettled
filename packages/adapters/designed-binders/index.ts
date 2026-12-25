import { defineAdapter, listedFacts, parseCsv, type RawItem } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { DATASET, manifest } from './manifest.ts';

const rowSchema = z.strictObject({
  id: z.string().regex(/^[a-z\d-]+$/),
  name: z.string().min(1),
  about: z.string().min(1),
  /** How many designs stuck to it in the laboratory. */
  bound: z.string().regex(/^[1-9]\d*$/),
  designers: z.string().min(1),
});

const fieldsSchema = rowSchema.omit({ id: true, name: true });

const rowsIn = (item: RawItem) => z.array(rowSchema).parse(parseCsv(item.body));

/**
 * Targets that somebody designed a protein for from scratch, and tested it. The table holds only a
 * share of the designs that failed, so we count the ones that worked and give no rate.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    rowsIn(item).map(({ id, name, ...fields }) => ({
      native_id: id,
      url: DATASET,
      title: name,
      fields,
    })),

  emit(record) {
    const { about, bound, designers } = fieldsSchema.parse(record.fields);
    return listedFacts({
      key: `designed-binder:${record.native_id}`,
      title: `Can a computer design a protein that sticks to ${record.title}?`,
      label: 'The question',
      question:
        'Can a computer design a new protein from scratch that sticks to this target when it is made and tested?',
      subfield: 'own:biological-design',
      tier: 'empirical',
      value: 'confirmed',
      word: `${bound} designs bound`,
      url: record.url,
      article: record.url,
      on: '2025-08-14',
      facts: [
        { name: 'The target', value: about },
        { name: 'Designs in the study that stuck to it', value: bound },
        { name: 'Designed by', value: designers },
      ],
    });
  },

  shapeOf: rowsIn,
  guards: { minRecords: 13, maxChangePct: 10, maxGonePct: 5 },
});

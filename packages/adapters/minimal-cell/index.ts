import {
  defineAdapter,
  listedFacts,
  parseCsv,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest, PAPER } from './manifest.ts';

const rowSchema = z.strictObject({
  gene: z.string().regex(/^JCVISYN3A_\d{4}$/),
  /** What the study could say about its protein, such as "Uncharacterized hydrolase". */
  label: z.string().startsWith('Uncharacterized').or(z.literal('Low specificity hydrolase')),
  needed: z.string(),
  letters: z.string().regex(/^\d+$/),
});

const fieldsSchema = z.object({ letters: z.string(), needed: z.string() });

/** What became of cells whose copy of the gene was broken. */
const NEEDED = {
  Essential: 'Yes. Cells without it die',
  Quasiessential: 'Partly. Cells without it grow slowly',
  Nonessential: 'No. Cells without it still grow',
} as const;

const rowsIn = (item: RawItem) => z.array(rowSchema).parse(parseCsv(item.body));

/**
 * Genes of unclear function in JCVI-syn3A, a bacterium whose genome was cut down in the laboratory
 * to little more than it needs. Its other genes stay out: most were named by likeness to a known
 * gene, which is not the same as settled.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    rowsIn(item).map(({ gene, label, ...fields }) => ({
      native_id: gene.slice(-4),
      url: PAPER,
      title: label,
      fields,
    })),

  emit(record) {
    const { letters, needed } = fieldsSchema.parse(record.fields);
    const gene = `JCVISYN3A_${record.native_id}`;
    return listedFacts({
      key: `minimal-cell:${record.native_id}`,
      title: `What does gene ${record.native_id} do in the minimal cell?`,
      names: [gene],
      label: 'The gene',
      question:
        'JCVI-syn3A is a living cell whose genome was designed in a laboratory and cut down to 493 genes. What is this one for?',
      subfield: 'own:biological-design',
      tier: 'empirical',
      value: 'stated_open',
      word: 'Unclear',
      url: record.url,
      article: record.url,
      on: '2019-01-18',
      facts: [
        { name: 'Does the cell need it?', value: readStatus(NEEDED, needed) },
        { name: 'What the study calls its protein', value: record.title ?? '' },
        { name: 'Length', value: `${Number(letters).toLocaleString('en-US')} letters of DNA` },
        { name: 'Gene', value: gene },
      ],
    });
  },

  shapeOf: rowsIn,
  guards: { minRecords: 90, maxChangePct: 5, maxGonePct: 5 },
});

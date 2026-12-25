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
  ensembl: z.string().regex(/^(ENSG\d{11}|DUX\d_HUMAN)$/),
  symbol: z.string().min(1),
  /** The part of the protein that can hold DNA. Empty when the study names none. */
  domain: z.string(),
  assessment: z.string(),
  motif: z.string(),
  /** The letters it holds best, with N where any letter will do. Empty when no letter stands out. */
  dna: z.string().regex(/^[ACGTN]*( \/ [ACGTN]+)*$/),
});

const fieldsSchema = rowSchema.omit({ ensembl: true, symbol: true });

/** What the study holds of each protein, in the column "TF re-assessment". */
const ASSESSMENTS = {
  'Known motif': 'confirmed',
  // Worked out from a close relative, and not measured.
  'Inferred motif': 'candidate',
  'Likely to be sequence specific TF': 'stated_open',
  'Unlikely to be sequence specific TF': 'not_replicated',
} as const;

const HOW_KNOWN = {
  'Motif (measured) - Lambert 2018': 'Measured, and known by 2018',
  'Motif (inferred) - Lambert 2018': 'Worked out from a similar protein, not measured',
  'New motif - Codebook': 'Measured by this study',
  'New motif - literature': 'Measured by others since 2018',
  'No motif - Codebook tested': 'This study tested it and found none',
  'No data': 'Not tested yet',
} as const;

const rowsIn = (item: RawItem) => z.array(rowSchema).parse(parseCsv(item.body));

/**
 * Transcription factors: proteins that find a short piece of DNA and turn the genes near it up or
 * down. The study says for each of them whether it is known which piece that is.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    rowsIn(item).map(({ ensembl, symbol, ...fields }) => ({
      native_id: ensembl,
      url: PAPER,
      title: symbol,
      fields,
    })),

  emit(record) {
    const { assessment, dna, domain, motif } = fieldsSchema.parse(record.fields);
    const name = record.title ?? record.native_id;
    return listedFacts({
      key: `dna-motif:${record.native_id}`,
      title: `Which DNA does the human protein ${name} recognize?`,
      names: [name],
      label: 'The question',
      question: `Some proteins turn genes up or down by holding on to a short piece of DNA with the right letters. Which letters does ${name} look for, if any?`,
      subfield: 'own:gene-regulation',
      tier: 'empirical',
      value: readStatus(ASSESSMENTS, assessment),
      word: assessment,
      url: record.url,
      article: record.url,
      on: '2026-08-05',
      facts: [
        ...(dna ? [{ name: 'Letters it prefers (N is any letter)', value: dna }] : []),
        { name: 'How this is known', value: readStatus(HOW_KNOWN, motif) },
        ...(domain ? [{ name: 'Part that can hold DNA', value: domain }] : []),
        { name: 'Gene', value: record.native_id },
      ],
    });
  },

  shapeOf: rowsIn,
  guards: { minRecords: 1600, maxChangePct: 5, maxGonePct: 5 },
});

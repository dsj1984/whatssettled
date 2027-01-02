import { defineAdapter, listedFacts, type RawItem, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const pairSchema = z.object({
  pairid: z.number().int(),
  drugid: z.string().regex(/^[A-Za-z]+:[\w.-]+$/),
  drugname: z.string().min(1),
  genesymbol: z.string().min(1),
  guidelinename: z.string().nullable(),
  guidelineurl: z.url({ protocol: /^https$/ }).nullable(),
  cpiclevel: z.string(),
  provisional: z.boolean(),
});

/**
 * What each level says of the gene. It is about the strength of the evidence, and the page repeats no
 * advice: what somebody should take is between them and a doctor.
 */
const LEVELS = {
  A: { value: 'confirmed', says: 'Yes, by strong evidence' },
  'A/B': { value: 'candidate', says: 'Probably. The final level is still to be set' },
  B: { value: 'candidate', says: 'Probably, by weaker evidence' },
  'B/C': { value: 'inconclusive', says: 'Not clear. The final level is still to be set' },
  C: {
    value: 'inconclusive',
    says: 'Not clear. There are studies, and they do not support a change in prescribing',
  },
  'C/D': { value: 'inconclusive', says: 'Not clear. The final level is still to be set' },
  D: { value: 'stated_open', says: 'Not known. There are few studies' },
  Retired: null,
} as const;

const fieldsSchema = z.object({
  drug: z.string(),
  drug_id: z.string(),
  gene: z.string(),
  guideline: z.string().nullable(),
  level: z.string(),
  /** Nobody has reviewed the evidence in full yet. */
  provisional: z.boolean(),
});

const pairsOf = (item: RawItem) => z.array(pairSchema).parse(JSON.parse(item.body));

/** Whether the variant of a gene that somebody has matters for how a drug works in them. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    pairsOf(item).flatMap((pair) => {
      if (readStatus(LEVELS, pair.cpiclevel) === null) return [];
      return [
        {
          native_id: String(pair.pairid),
          url: pair.guidelineurl ?? manifest.homeUrl,
          title: `Does the gene ${pair.genesymbol} matter for how ${pair.drugname} works?`,
          fields: {
            drug: pair.drugname,
            drug_id: pair.drugid,
            gene: pair.genesymbol,
            guideline: pair.guidelinename,
            level: pair.cpiclevel,
            provisional: pair.provisional,
          },
        },
      ];
    }),

  emit(record) {
    const { drug, drug_id, gene, guideline, level, provisional } = fieldsSchema.parse(
      record.fields,
    );
    const verdict = readStatus(LEVELS, level);
    if (verdict === null) throw new Error(`${record.native_id} is retired`);
    return listedFacts({
      key: `gene-drug:${gene}-${drug_id.replace(':', '-')}`.toLowerCase(),
      title: record.title ?? '',
      names: [`${gene} and ${drug}`],
      label: 'The question',
      question: null,
      // Pharmacology and Genetics.
      subfield: '3004',
      also: ['1311'],
      tier: 'empirical',
      // A level that nobody has reviewed in full settles nothing.
      value: provisional && verdict.value === 'confirmed' ? 'candidate' : verdict.value,
      word: `${provisional ? 'Provisional level' : 'Level'} ${level}`,
      url: record.url,
      article: record.url,
      facts: [
        {
          name: 'The answer',
          value:
            provisional && verdict.value === 'confirmed'
              ? 'Probably. The full review is still to come'
              : verdict.says,
        },
        { name: 'Gene', value: gene },
        { name: 'Drug', value: drug },
        ...(guideline ? [{ name: 'Guideline', value: guideline, url: record.url }] : []),
      ],
    });
  },

  shapeOf: pairsOf,
  guards: { minRecords: 500, maxChangePct: 10, maxGonePct: 5 },
});

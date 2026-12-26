import {
  defineAdapter,
  type FactsInput,
  nameActor,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { ANSWER_KINDS, type StatementAnswer } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const VERDICTS = {
  'Wiped out': 'solved_unspecified',
  'Can be cured': 'confirmed',
  'Can be cured in some cases': 'mixed',
  'No cure yet': 'stated_open',
  'Most people get better': 'candidate',
  'Can be treated': 'reported',
} as const;
type Word = keyof typeof VERDICTS;

/** Without a source it comes from the page of MedlinePlus about the disease. */
const saidSchema = z.object({
  quote: z.string().min(1).optional(),
  source: z.string().min(1).optional(),
  url: z.httpUrl().optional(),
});
type Said = z.output<typeof saidSchema>;
const answerSchema = saidSchema.extend({ kind: z.enum(ANSWER_KINDS) });
type Answer = z.output<typeof answerSchema>;

const fieldsSchema = z.object({
  /** The name as it stands inside a sentence. */
  in_text: z.string().min(1),
  names: z.array(z.string()).default([]),
  subfield: z.string().regex(/^\d{4}$/),
  /** The number that GenCC uses too, so that genes lead here. */
  mondo: z
    .string()
    .regex(/^MONDO:\d+$/)
    .nullable()
    .default(null),
  mondo_name: z.string().nullable().default(null),
  verdict: z.string().min(1),
  cure: saidSchema.nullable().default(null),
  cause: answerSchema.nullable().default(null),
  prevent: answerSchema.nullable().default(null),
  treat: answerSchema.nullable().default(null),
  wiped_out: answerSchema.nullable().default(null),
});

const bodySchema = z.object({
  read_at: z.iso.date(),
  diseases: z.record(
    z.string().regex(/^[a-z0-9]+$/),
    fieldsSchema.extend({
      title: z.string().min(1),
      /** Where the disease has no page at MedlinePlus. */
      url: z.httpUrl().optional(),
      /** Entries of Orphanet for the same disease, which get no page of their own. */
      orphanet: z.array(z.string()),
    }),
  ),
});

const CURED: Readonly<Record<Word, readonly [StatementAnswer['kind'], string]>> = {
  'Wiped out': ['unknown', 'Nobody catches it any more, so the question does not come up.'],
  'Can be cured': ['yes', 'Yes, in most cases.'],
  'Can be cured in some cases': ['partly', 'In some cases.'],
  'No cure yet': ['no', 'Not yet.'],
  'Most people get better': ['partly', 'Most people get better, often without a cure.'],
  'Can be treated': ['unknown', 'We found no clear statement.'],
};
const SAYS: Readonly<Record<StatementAnswer['kind'], string>> = {
  yes: 'Yes.',
  partly: 'In part.',
  no: 'No.',
  unknown: 'We found no clear statement.',
};

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item: RawItem) {
    const { diseases } = bodySchema.parse(JSON.parse(item.body));
    return Object.entries(diseases).map(([slug, { title, url, orphanet: _, ...fields }]) => ({
      native_id: slug,
      url: url ?? `https://medlineplus.gov/${slug}.html`,
      title,
      fields: { ...fields },
    }));
  },

  emit(record): FactsInput {
    const fields = fieldsSchema.parse(record.fields);
    const { cure, mondo, names, in_text, verdict } = fields;
    const name = record.title ?? in_text;
    const value = readStatus(VERDICTS, verdict);
    const own =
      new URL(record.url).hostname === 'medlineplus.gov'
        ? manifest.name
        : 'US Centers for Disease Control and Prevention';
    const from = (said: Said | null) => ({
      ...(said?.quote ? { quote: said.quote } : {}),
      source: said?.source ?? own,
      url: said?.url ?? record.url,
    });
    const answerTo = (question: string, answer: Answer | null): StatementAnswer => {
      const kind = answer?.kind ?? 'unknown';
      return { question, kind, answer: SAYS[kind], ...from(answer) };
    };
    const [kind, cured] = CURED[verdict as Word];
    // Where nobody speaks of a cure, the page rests on what is said about treatment.
    const basis = from(cure ?? fields.treat);
    const actor = nameActor(basis.source, 'organization');
    return {
      page: {
        key: `disease:${mondo ? mondo.toLowerCase().replace(':', '-') : `medlineplus-${record.native_id}`}`,
        title: `Can ${in_text} be cured?`,
        names: [name, ...names],
        label: 'The cure',
        subfields: [fields.subfield],
      },
      statements: [
        {
          key: 'cure',
          role: 'main',
          label: 'The cure',
          kind: 'natural',
          language: 'en',
          body: null,
          identity_text: `${name} can be cured. MedlinePlus ${record.native_id}.`,
          lean_name: null,
          context_json: {
            answers: [
              answerTo('Is the cause known?', fields.cause),
              answerTo('Can it be prevented?', fields.prevent),
              answerTo('Can it be treated?', fields.treat),
              { question: 'Can it be cured?', kind, answer: cured, ...from(cure) },
              ...(fields.wiped_out ? [answerTo('Has it been wiped out?', fields.wiped_out)] : []),
            ],
            facts: names.length > 0 ? [{ name: 'Also called', value: names.join('; ') }] : [],
          },
          license_spdx: manifest.license.spdx,
        },
      ],
      actors: [actor],
      positions: [
        {
          statement_key: 'cure',
          tier: 'empirical',
          value,
          original_word: basis.quote ?? verdict,
          source_url: basis.url,
          asserted_at: null,
          said_by: actor.id,
        },
      ],
    };
  },

  shapeOf: (item) => Object.values(bodySchema.parse(JSON.parse(item.body)).diseases),
  guards: { minRecords: 300, maxChangePct: 20, maxGonePct: 5 },
});

import {
  defineAdapter,
  nameActor,
  type ParsedRecord,
  parseCsv,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { kindsOf, MONDO } from './kinds.ts';
import { manifest, VERDICTS_URL } from './manifest.ts';

const fieldsSchema = z.object({
  gene: z.string().min(1),
  gene_id: z.string().regex(/^HGNC:\d+$/),
  disease: z.string().min(1),
  disease_id: z.string().regex(/^MONDO:\d+$/),
  /** The disease and the wider kinds it belongs to, the narrowest first. For the rings.
   * Records from before 2026-12-25 lack it. */
  kinds: z.array(z.string()).default([]),
  inheritance: z.string().min(1),
  inheritance_id: z.string().regex(/^HP:\d+$/),
  group: z.string().min(1),
  verdict: z.string(),
  date: z.iso.date().nullable(),
  /** Whether the link gets a page: several groups judged it, or one is sure either way. */
  opens: z.boolean(),
});
type Fields = z.output<typeof fieldsSchema>;
const kindsSchema = z.record(z.string(), z.array(z.string()));

/**
 * The scale all groups share. "Supportive" is for groups that do not grade the evidence.
 * "No Known Disease Relationship" means that nobody has reported evidence yet.
 */
const VERDICTS = {
  Definitive: 'confirmed',
  Strong: 'confirmed',
  Moderate: 'reported',
  Supportive: 'reported',
  Limited: 'candidate',
  'No Known Disease Relationship': 'candidate',
  'Disputed Evidence': 'disputed',
  'Refuted Evidence': 'refuted',
} as const;
/** Verdicts that are enough from one group: the link is shown, or it is in doubt or denied. */
const SURE: readonly string[] = ['Definitive', 'Strong', 'Disputed Evidence', 'Refuted Evidence'];

/** Earlier dates are typing errors. No group graded evidence before then. */
const FIRST_YEAR = '2000';

type Row = Record<string, string>;

const linkOf = (row: Row) => `${row.gene_curie} ${row.disease_curie} ${row.moi_curie}`;

function dateOf(text: string): string | null {
  const [date = ''] = text.split(/[ T]/);
  return z.iso.date().safeParse(date).success && date >= FIRST_YEAR ? date : null;
}

/** The report of the group itself, or else the page of the gene. */
function urlOf(row: Row): string {
  const report = URL.parse(row.submitted_as_public_report_url ?? '');
  return report?.protocol === 'https:' ? report.href : `${manifest.homeUrl}genes/${row.gene_curie}`;
}

/** One entry for each verdict, on links that more than one group judged or one is sure about. */
function parseVerdicts(item: RawItem): ParsedRecord[] {
  const kinds = new Map(Object.entries(kindsSchema.parse(JSON.parse(item.context.kinds ?? '{}'))));
  const links = new Map<string, Row[]>();
  for (const row of parseCsv(item.body)) {
    links.set(linkOf(row), [...(links.get(linkOf(row)) ?? []), row]);
  }
  return [...links.values()].flatMap((rows) => {
    const groups = new Set(rows.map((row) => row.submitter_curie));
    const opens =
      groups.size > 1 || rows.some((row) => SURE.includes(row.classification_title ?? ''));
    if (!opens) return [];
    return rows.map((row) => {
      const fields: Fields = {
        gene: row.gene_symbol ?? '',
        gene_id: row.gene_curie ?? '',
        disease: row.disease_title ?? '',
        disease_id: row.disease_curie ?? '',
        kinds: kinds.get(row.disease_curie ?? '') ?? [],
        inheritance: row.moi_title ?? '',
        inheritance_id: row.moi_curie ?? '',
        group: row.submitter_title ?? '',
        verdict: row.classification_title ?? '',
        date: dateOf(row.submitted_as_date ?? ''),
        opens,
      };
      return {
        native_id: row.sgc_id ?? '',
        url: urlOf(row),
        title: `${fields.gene} and ${fields.disease}`,
        fields,
        locator: { version: row.version_number ?? null },
      };
    });
  });
}

const slug = (id: string) => id.toLowerCase().replace(':', '-');

/** "autosomal dominant inheritance", or null when the group did not say. */
function inheritanceOf({ inheritance }: Fields): string | null {
  if (inheritance === 'Unknown') return null;
  const words = inheritance.replace(/ inheritance$/, '');
  return `${words.charAt(0).toLowerCase()}${words.slice(1)}`.replace(/^([xy])-/, (letter) =>
    letter.toUpperCase(),
  );
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '3',

  // Asking for the version counts as a download, and there is a limit of 20 a day.
  probe: async () => null,
  async *fetch({ http }) {
    const { body } = await http.get(VERDICTS_URL);
    const diseases = parseCsv(body).map((row) => row.disease_curie ?? '');
    const kinds = kindsOf((await http.get(MONDO)).body, diseases);
    // Only the part of the ontology that these diseases need, which is 2% of it.
    const context = { kinds: JSON.stringify(Object.fromEntries(kinds)) };
    yield { name: 'submissions-export-csv', url: VERDICTS_URL, body, context };
  },
  parse: parseVerdicts,

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { gene, gene_id, disease, disease_id, group } = fields;
    const inheritance = inheritanceOf(fields);
    const actor = nameActor(group, 'organization');
    const how = inheritance ? `, with ${inheritance} inheritance` : '';
    const body = `Changes in the gene ${gene} cause ${disease}${how}.`;
    return {
      page: {
        key: `gene-disease:${[gene_id, disease_id, fields.inheritance_id].map(slug).join('/')}`,
        title: `Does the gene ${gene} cause ${disease}?${inheritance ? ` (${inheritance})` : ''}`,
        names: [gene, disease],
        label: 'The link',
        // Genetics (clinical), which keeps to the rules for medicine, and Genetics.
        subfields: ['2716', '1311'],
        opens: fields.opens,
      },
      statements: [
        {
          key: 'link',
          role: 'main',
          label: 'The link',
          kind: 'natural',
          language: 'en',
          body,
          identity_text: body,
          lean_name: null,
          context_json: {
            facts: [
              { name: 'Gene', value: `${gene} (${gene_id})` },
              { name: 'Disease', value: `${disease} (${disease_id})` },
              { name: 'Inheritance', value: inheritance ?? 'Not stated' },
            ],
          },
          license_spdx: manifest.license.spdx,
        },
      ],
      actors: [actor],
      positions: [
        {
          statement_key: 'link',
          tier: 'empirical',
          value: readStatus(VERDICTS, fields.verdict),
          original_word: fields.verdict,
          source_url: record.url,
          asserted_at: fields.date,
          said_by: actor.id,
        },
      ],
    };
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 10_000, maxChangePct: 10, maxGonePct: 5 },
});

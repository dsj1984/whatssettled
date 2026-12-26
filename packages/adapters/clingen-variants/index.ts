import {
  defineAdapter,
  type HttpClient,
  nameActor,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { compareText } from '@whatssettled/core';
import { z } from 'zod';
import { manifest, VARIANTS_URL } from './manifest.ts';

/** The columns that are read. The others hold the reasoning, at 2 KB for each row. */
const COLUMNS = {
  variation: '#Variation',
  clinvar: 'ClinVar Variation Id',
  allele: 'Allele Registry Id',
  spellings: 'HGVS Expressions',
  gene: 'HGNC Gene Symbol',
  disease: 'Disease',
  disease_id: 'Mondo Id',
  inheritance: 'Mode of Inheritance',
  verdict: 'Assertion',
  panel: 'Expert Panel',
  date: 'Approval Date',
  retracted: 'Retracted',
  url: 'Evidence Repo Link',
} as const;
type Column = keyof typeof COLUMNS;
const rowSchema = z.record(z.enum(Object.keys(COLUMNS) as [Column, ...Column[]]), z.string());
type Row = z.output<typeof rowSchema>;

/**
 * The scale of all laboratories. "Likely" means more than nine chances in ten, and a page that
 * says so in the word of the panel is still no clear yes.
 */
const VERDICTS = {
  Pathogenic: 'confirmed',
  'Likely Pathogenic': 'candidate',
  'Uncertain Significance': 'stated_open',
  'Likely Benign': 'refuted',
  Benign: 'refuted',
} as const;

const fieldsSchema = z.object({
  gene: z.string().min(1),
  /** The change, as laboratories write it, such as "c.1978C>T (p.Arg660Cys)". */
  change: z.string().min(1),
  /** What it does to the protein. For the rings. */
  kind: z.enum(['cut', 'swap', 'silent', 'other']),
  disease: z.string().min(1),
  disease_id: z.string().regex(/^MONDO:\d+$/),
  inheritance: z.string(),
  panel: z.string().min(1),
  verdict: z.string(),
  date: z.iso.date().nullable(),
  clinvar: z.string().regex(/^\d+$/).nullable(),
});

/** Fields hold quotation marks that open nothing, so this is no CSV. */
function rowsOf(table: string): Row[] {
  const [head = '', ...lines] = table.split(/\r?\n/).filter((line) => line !== '');
  const names = head.split('\t');
  const columns = Object.entries(COLUMNS).map(([key, name]) => {
    const at = names.indexOf(name);
    if (at === -1) throw new Error(`The list has no column ${name}`);
    return [key, at] as const;
  });
  return lines.map((line) => {
    const cells = line.split('\t');
    const row = Object.fromEntries(columns.map(([key, at]) => [key, cells[at]?.trim() ?? '']));
    // The first of a dozen ways to write the same change.
    return rowSchema.parse({ ...row, spellings: row.spellings?.split(',')[0] });
  });
}

const LONGEST_CHANGE = 70;

/** "c.1978C>T (p.Arg660Cys)", or the number of the change when that is too long to read. */
function changeOf({ variation, spellings, allele }: Row): string {
  const name = variation || spellings;
  const [change = ''] = /\b[cgmn]\.\S+(?: \(p\.[^)]+\))?/.exec(name) ?? [];
  return change === '' || change.length > LONGEST_CHANGE ? `number ${allele}` : change;
}

function kindOf(change: string) {
  if (/Ter|fs|\*/.test(change)) return 'cut';
  if (change.includes('=')) return 'silent';
  return /\(p\.[A-Z][a-z]{2}\d+[A-Z][a-z]{2}\)/.test(change) ? 'swap' : 'other';
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const linkOf = ({ allele, disease_id, inheritance }: Row) =>
  `${allele}/${slug(disease_id)}/${slug(inheritance) || 'unknown'}`;

/** One row for each link of a change and a disease. A panel that judged twice means its last word. */
function newestOf(rows: readonly Row[]): Row[] {
  const links = new Map<string, Row>();
  for (const row of rows) {
    if (row.retracted === 'true' || !/^CA\d+$/.test(row.allele)) continue;
    const link = linkOf(row);
    const known = links.get(link);
    if (!known || known.date <= row.date) links.set(link, row);
  }
  return [...links].sort(([a], [b]) => compareText(a, b)).map(([, row]) => row);
}

async function* fetchVariants(http: HttpClient): AsyncIterable<RawItem> {
  const { body } = await http.get(VARIANTS_URL);
  yield {
    name: 'variants.json',
    url: VARIANTS_URL,
    body: JSON.stringify(newestOf(rowsOf(body))),
    context: {},
  };
}

const variantsOf = (item: RawItem) => z.array(rowSchema).parse(JSON.parse(item.body));

/** "autosomal dominant inheritance". Null when the panel did not say. */
function inheritanceOf(written: string): string | null {
  const [mode = ''] = written.split(' (');
  if (mode === '' || mode.startsWith('Undetermined')) return null;
  return mode.startsWith('X-') ? mode : mode.charAt(0).toLowerCase() + mode.slice(1);
}

/** Which changes in a gene cause a disease, by the panels of ClinGen. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  probe: async () => null,
  fetch: ({ http }) => fetchVariants(http),

  parse: (item) =>
    variantsOf(item).map((row) => {
      const change = changeOf(row);
      return {
        native_id: linkOf(row),
        url: row.url,
        title: `Does the change ${change} in the gene ${row.gene} cause ${row.disease}?`,
        fields: {
          gene: row.gene,
          change,
          kind: kindOf(change),
          disease: row.disease,
          disease_id: row.disease_id,
          inheritance: row.inheritance,
          panel: `ClinGen ${row.panel.replace(/\s*VCEP$/, '')} Expert Panel`,
          verdict: row.verdict,
          date: z.iso.date().safeParse(row.date).success ? row.date : null,
          clinvar: /^\d+$/.test(row.clinvar) ? row.clinvar : null,
        },
      };
    }),

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { gene, change, disease, disease_id, panel, verdict, clinvar } = fields;
    const inheritance = inheritanceOf(fields.inheritance);
    const actor = nameActor(panel, 'organization');
    const body = `The change ${change} in the gene ${gene} causes ${disease}${inheritance ? `, with ${inheritance}` : ''}.`;
    const [allele = ''] = record.native_id.split('/');
    const elsewhere: Record<string, string>[] = clinvar
      ? [
          {
            name: 'In ClinVar',
            value: clinvar,
            url: `https://www.ncbi.nlm.nih.gov/clinvar/variation/${clinvar}/`,
          },
        ]
      : [];
    return {
      page: {
        key: `gene-variant:${record.native_id}`,
        title: record.title ?? body,
        names: [`${gene} ${change}`, allele],
        label: 'The link',
        // Genetics (clinical), which keeps to the rules for medicine, and Genetics.
        subfields: ['2716', '1311'],
        opens: true,
      },
      statements: [
        {
          key: 'link',
          role: 'main',
          label: 'The link',
          kind: 'natural',
          language: 'en',
          body,
          identity_text: `gene-variant:${record.native_id}`,
          lean_name: null,
          context_json: {
            facts: [
              { name: 'Gene', value: gene },
              { name: 'Change', value: `${change} (${allele})` },
              { name: 'Disease', value: `${disease} (${disease_id})` },
              { name: 'Inheritance', value: inheritance ?? 'Not stated' },
              ...elsewhere,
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
          value: readStatus(VERDICTS, verdict),
          original_word: verdict,
          source_url: record.url,
          asserted_at: fields.date,
          said_by: actor.id,
        },
      ],
    };
  },

  shapeOf: (item) => variantsOf(item),
  guards: { minRecords: 12_000, maxChangePct: 10, maxGonePct: 5 },
});

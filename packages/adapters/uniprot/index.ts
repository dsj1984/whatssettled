import {
  defineAdapter,
  type HttpClient,
  listedFacts,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';
import { cautionAbout, nameOf } from './proteins.ts';

const rowSchema = z.object({
  Entry: z.string().regex(/^[A-Z\d]{6,10}$/),
  'Protein names': z.string().min(1),
  'Gene Names (primary)': z.string(),
  'Protein existence': z.string(),
  Caution: z.string(),
  'Protein families': z.string(),
  Proteomes: z.string(),
  Length: z.coerce.number().int().positive(),
});

// Every human protein that a curator has read, 500 a page. The address that sends all of them
// at once, `/uniprotkb/stream`, is closed to robots.
const PROTEINS =
  'https://rest.uniprot.org/uniprotkb/search?query=(organism_id:9606)+AND+(reviewed:true)&fields=accession,protein_name,gene_primary,protein_existence,cc_caution,protein_families,xref_proteomes,length&format=tsv&size=500';

/** How UniProt knows of a protein. https://www.uniprot.org/help/protein_existence */
const EXISTENCE = {
  'Evidence at protein level': 'confirmed',
  // The gene is read, and nobody has shown that a protein comes of it.
  'Evidence at transcript level': 'candidate',
  // Related species have it, so it probably exists.
  'Inferred from homology': 'candidate',
  Predicted: 'stated_open',
  Uncertain: 'stated_open',
} as const;

const fieldsSchema = z.object({
  gene: z.string().nullable(),
  existence: z.string(),
  caution: z.string().nullable(),
  // These sort the proteins into groups for the rings.
  family: z.string().nullable(),
  chromosome: z.string().nullable(),
  /** In amino acids. */
  length: z.number(),
});

/** Tabs between the cells and nothing quoted, so this is no CSV. */
function rowsIn(item: RawItem) {
  const [header = [], ...rows] = item.body
    .replace(/\n+$/, '')
    .split('\n')
    .map((line) => line.split('\t'));
  return rows.map((row) =>
    rowSchema.parse(Object.fromEntries(header.map((name, at) => [name, row[at]]))),
  );
}

async function* fetchPages(http: HttpClient): AsyncIterable<RawItem> {
  let url: string | null = PROTEINS;
  for (let page = 1; url; page += 1) {
    if (page > 100) throw new Error('UniProt sent more than 100 pages');
    const { body, next = null } = await http.get(url);
    yield { name: `proteins-${String(page).padStart(3, '0')}.tsv`, url, body, context: {} };
    url = next;
  }
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  probe: async () => null,
  fetch: ({ http }) => fetchPages(http),

  parse: (item) =>
    rowsIn(item).map((row) => ({
      native_id: row.Entry,
      url: `https://www.uniprot.org/uniprotkb/${row.Entry}/entry`,
      title: nameOf(row['Protein names']),
      fields: {
        gene: row['Gene Names (primary)'] || null,
        existence: row['Protein existence'],
        caution: cautionAbout(row.Caution),
        family: row['Protein families'].split('; ')[0] || null,
        // "UP000005640: Chromosome 22"
        chromosome: /: Chromosome (\w+)/.exec(row.Proteomes)?.[1] ?? null,
        length: row.Length,
      },
    })),

  emit(record) {
    const { gene, existence, caution } = fieldsSchema.parse(record.fields);
    const name = record.title ?? '';
    return listedFacts({
      key: `protein:${record.native_id}`,
      title: `Does the human protein ${name} exist?`,
      names: [name, ...(gene && gene !== name ? [gene] : [])],
      label: 'The protein',
      question: `Does the human body really make the protein ${name}, or do we only know a gene that looks as if it could?`,
      subfield: '1312',
      tier: 'empirical',
      value: readStatus(EXISTENCE, existence),
      word: existence,
      url: record.url,
      article: record.url,
      facts: [
        ...(gene ? [{ name: 'Gene', value: gene }] : []),
        ...(caution ? [{ name: 'What UniProt warns', value: caution }] : []),
      ],
    });
  },

  shapeOf: rowsIn,
  guards: { minRecords: 19_000, maxChangePct: 5, maxGonePct: 2 },
});

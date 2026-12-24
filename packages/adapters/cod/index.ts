import {
  defineAdapter,
  doiUrl,
  type HttpClient,
  normalizeDoi,
  type RawItem,
  readStatus,
  stripTags,
  teamActor,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const PAGE_SIZE = 100;

const entrySchema = z.object({
  id: z.string(),
  attributes: z.object({
    _cod_status: z.string(),
    _cod_doi: z.string().nullable(),
    _cod_title: z.string().nullable(),
    _cod_year: z.string().nullable(),
    _cod_authors: z.string().nullable(),
    _cod_journal: z.string().nullable(),
    chemical_formula_descriptive: z.string().nullable(),
    elements: z.array(z.string()),
  }),
});
const pageSchema = z.object({
  data: z.array(entrySchema),
  meta: z.object({ data_returned: z.number() }),
});

const fieldsSchema = z.object({
  authors: z.string(),
  elements: z.array(z.string()),
  entry: z.string(),
  formula: z.string().nullable(),
  journal: z.string().nullable(),
  status: z.string(),
  year: z.string().nullable(),
});

const STATUSES = { retracted: 'retracted' } as const;

const INORGANIC_CHEMISTRY = '1604';
const ORGANIC_CHEMISTRY = '1605';
/** Carbon with these alone is organic. Any other element, usually a metal, makes it inorganic. */
const ORGANIC_ELEMENTS = new Set('C H D N O F Cl Br I S P B Si'.split(' '));

/** Diamond and the like are carbon alone, and count as inorganic. */
function isOrganic(elements: readonly string[]): boolean {
  return (
    elements.length > 1 &&
    elements.includes('C') &&
    elements.every((element) => ORGANIC_ELEMENTS.has(element))
  );
}

async function* fetchEntries(http: HttpClient): AsyncIterable<RawItem> {
  for (let offset = 0, total = 1; offset < total; offset += PAGE_SIZE) {
    const url = new URL(manifest.api.path, manifest.api.baseUrl);
    for (const [key, value] of Object.entries(manifest.api.query)) url.searchParams.set(key, value);
    url.searchParams.set('page_offset', String(offset));
    const { body } = await http.get(url.href);
    total = pageSchema.parse(JSON.parse(body)).meta.data_returned;
    yield { name: `structures-${offset}.json`, url: url.href, body, context: {} };
  }
}

/** Titles mix HTML with the marks of the CIF format: `^2^` is raised, and `~3~` is lowered. */
function cleanTitle(title: string): string {
  return stripTags(title)
    .replace(/\^([^^]*)\^/g, '$1')
    .replace(/~([^~]*)~/g, '$1')
    .replace(/\\\s+/g, '')
    .replace(/\{([+-])\}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** "Zhong, H.; Zeng, X.-R.; Yang, X.-M." becomes "Zhong et al." */
function authorsLabel(authors: string): string {
  const names = authors.split(';').map((name) => name.split(',')[0]?.trim() ?? '');
  const [first = '', second] = names;
  if (names.length === 2) return `${first} and ${second}`;
  return names.length > 2 ? `${first} et al.` : first;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  probe: async () => null,
  fetch: ({ http }) => fetchEntries(http),

  parse(item) {
    return pageSchema.parse(JSON.parse(item.body)).data.flatMap(({ id, attributes }) => {
      // The DOI of the paper is what ties an entry to the notice about it.
      if (!attributes._cod_doi) return [];
      return [
        {
          native_id: normalizeDoi(attributes._cod_doi),
          url: `https://www.crystallography.net/cod/${id}.html`,
          title: cleanTitle(attributes._cod_title ?? '') || null,
          fields: {
            authors: attributes._cod_authors ?? '',
            elements: attributes.elements,
            entry: id,
            formula: attributes.chemical_formula_descriptive,
            journal: attributes._cod_journal,
            status: attributes._cod_status,
            year: attributes._cod_year,
          },
        },
      ];
    });
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { elements, entry, formula, journal, year } = fields;
    const doi = record.native_id;
    const paper = doiUrl(doi);
    const authors = authorsLabel(fields.authors);
    const label = year ? `${authors} (${year})` : authors;
    const title = record.title ?? `COD entry ${entry}`;
    const body = `The crystal structure reported in “${title}”, ${label}.`;
    const team = teamActor(doi, label, paper);
    const facts = [
      ['Formula', formula],
      ['Published in', journal],
      ['Database entry', `COD ${entry}`],
    ].flatMap(([name, value]) => (name && value ? [{ name, value }] : []));
    return {
      page: {
        key: `paper:${doi}`,
        title,
        names: [label, doi, `COD ${entry}`],
        label: 'The structure',
        subfields: [isOrganic(elements) ? ORGANIC_CHEMISTRY : INORGANIC_CHEMISTRY],
        opens: true,
      },
      statements: [
        {
          key: 'structure',
          role: 'main',
          label: 'The structure',
          kind: 'natural',
          language: 'en',
          body,
          identity_text: body,
          lean_name: null,
          context_json: { basis: 'title', facts },
          license_spdx: manifest.license.spdx,
        },
      ],
      positions: [
        {
          statement_key: 'structure',
          tier: 'empirical',
          value: readStatus(STATUSES, fields.status),
          original_word: fields.status,
          source_url: record.url,
          asserted_at: null,
        },
      ],
      actors: [team],
      claims: [
        {
          key: 'paper',
          kind: 'result',
          title,
          claimed_at: year,
          not_shown: null,
          source_url: paper,
          actor_ids: [team.id],
        },
      ],
      evidence: [
        {
          key: 'paper',
          claim_key: 'paper',
          kind: 'paper',
          url: paper,
          version_ref: null,
          external_id: doi,
          details_json: {},
          stance: 'supports',
        },
      ],
      assertions: [
        {
          claim_key: 'paper',
          dimension: 'claimed',
          value: 'asserted',
          actor_id: team.id,
          method: 'reported',
          method_detail: null,
          evidence_key: null,
          source_url: paper,
          asserted_at: year,
        },
      ],
      refs: [{ scheme: 'doi', value: doi, relation: 'same' }],
    };
  },

  shapeOf: (item) => pageSchema.parse(JSON.parse(item.body)).data.map((each) => each.attributes),
  guards: { minRecords: 100, maxChangePct: 10, maxGonePct: 10 },
});

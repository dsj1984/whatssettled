import {
  animalNameKey,
  defineAdapter,
  doiUrl,
  normalizeDoi,
  parseCsv,
  type RawItem,
  readStatus,
  zenodoFile,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const fieldsSchema = z.object({
  /** The scientific name, such as "Giraffa reticulata". */
  name: z.string(),
  author: z.string(),
  year: z.string(),
  family: z.string(),
  order: z.string(),
  countries: z.array(z.string()),
  flagged: z.string(),
  /** Why the list treats it as it does, in its own words. */
  note: z.string().nullable(),
  cites: z.array(z.string()),
});
type Fields = z.output<typeof fieldsSchema>;

/**
 * Everything in the list is a species to its editors. Some they mark as questionable,
 * often because of the genus. That is weaker support, and does not deny the species.
 */
const FLAGS = {
  '0': { value: 'confirmed', word: 'Species' },
  '1': { value: 'reported', word: 'Species, flagged as questionable' },
} as const;

/** The words the editors use when an animal was part of another species before. */
const SPLIT = /\bsplit from\b/;

type Row = Record<string, string>;

function known(value: string | undefined): string | null {
  const text = value?.trim() ?? '';
  return text === '' || text === 'NA' ? null : text;
}

function keyOf({ name, author, year, family }: Fields): string | null {
  return animalNameKey({ epithet: name.split(' ').at(-1) ?? '', author, year, family });
}

function fieldsOf(row: Row): Fields {
  const citations = row.taxonomyNotesCitation ?? '';
  return {
    name: (row.sciName ?? '').replaceAll('_', ' '),
    author: row.authoritySpeciesAuthor ?? '',
    year: row.authoritySpeciesYear ?? '',
    family: row.family ?? '',
    order: row.order ?? '',
    countries: known(row.countryDistribution)?.split('|') ?? [],
    flagged: row.flagged ?? '',
    note: known(row.taxonomyNotes),
    cites: [
      ...new Set(
        [...citations.matchAll(/\bdoi:\s*(10\.\d{4,9}\/[^\s|]+)/gi)].map(([, doi = '']) =>
          normalizeDoi(doi.replace(/[.,;]+$/, '')),
        ),
      ),
    ],
  };
}

/** The species whose standing is or was in question. For the other 5,900 there is nothing to ask. */
function parseSpecies(item: RawItem) {
  const rows = parseCsv(item.body).map((row) => ({ row, fields: fieldsOf(row) }));
  const uses = new Map<string | null, number>();
  for (const { fields } of rows) uses.set(keyOf(fields), (uses.get(keyOf(fields)) ?? 0) + 1);
  return rows
    .filter(({ fields }) => fields.flagged !== '0' || SPLIT.test(fields.note ?? ''))
    .filter(({ fields }) => keyOf(fields) !== null && uses.get(keyOf(fields)) === 1)
    .map(({ row, fields }) => ({
      native_id: row.id ?? '',
      url: `https://www.mammaldiversity.org/taxon/${row.id}/`,
      title: known(row.mainCommonName) ?? fields.name,
      fields,
      locator: { version: item.context.commit ?? null },
    }));
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  ...zenodoFile('4139722', /^MDD_v[\d.]+_\d+species\.csv$/),
  parse: parseSpecies,

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const { name, author, year, family, order, countries, note, cites } = fields;
    const key = keyOf(fields);
    if (key === null) throw new Error(`${record.native_id} has no author, year or family`);
    const common = record.title ?? name;
    const { value, word } = readStatus(FLAGS, fields.flagged);
    const body = `The ${common} (${name}) is a species of its own and not part of another species.`;
    return {
      page: {
        key: `animal-species:${key}`,
        title: `Is the ${common} a species of its own?`,
        names: [common, name],
        label: 'The species',
        // Ecology, Evolution, Behavior and Systematics.
        subfields: ['1105'],
        opens: true,
      },
      statements: [
        {
          key: 'species',
          role: 'main',
          label: 'The species',
          kind: 'natural',
          language: 'en',
          body,
          identity_text: body,
          lean_name: null,
          context_json: {
            facts: [
              { name: 'Scientific name', value: name },
              { name: 'Family', value: `${family}, ${order}` },
              { name: 'First described', value: `${author}, ${year}` },
              ...(countries.length > 0 ? [{ name: 'Lives in', value: countries.join(', ') }] : []),
              ...(note ? [{ name: `Note by the ${manifest.name}`, value: note }] : []),
              ...cites.map((doi) => ({ name: 'Paper it cites', value: doi, url: doiUrl(doi) })),
            ],
          },
          license_spdx: manifest.license.spdx,
        },
      ],
      positions: [
        {
          statement_key: 'species',
          tier: 'empirical',
          value,
          original_word: word,
          source_url: record.url,
          asserted_at: null,
        },
      ],
      refs: [{ scheme: 'animal-name', value: key, relation: 'same' }],
    };
  },

  shapeOf: (item) => parseCsv(item.body),
  guards: { minRecords: 800, maxChangePct: 10, maxGonePct: 10 },
});

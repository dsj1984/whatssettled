import {
  defineAdapter,
  type FactsInput,
  nameActor,
  type ParsedRecord,
  type RawItem,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const LISTS = {
  worms: {
    name: 'World Register of Marine Species',
    urlOf: (id: string) => `https://www.marinespecies.org/aphia.php?p=taxdetails&id=${id}`,
  },
  itis: {
    name: 'Integrated Taxonomic Information System',
    urlOf: (id: string) =>
      `https://www.itis.gov/servlet/SingleRpt/SingleRpt?search_topic=TSN&search_value=${id}`,
  },
} as const;
type List = keyof typeof LISTS;

const verdictSchema = z.strictObject({
  /** The number of the name in the list. */
  id: z.string().regex(/^\d+$/),
  /** "species", "doubtful", or the species that it is a part of. */
  says: z.string().min(1),
  updated: z.iso.date().optional(),
});
const speciesSchema = z.strictObject({
  /** The scientific name. */
  name: z.string().min(1),
  /** What sort of animal it is, such as "sea snail". */
  kind: z.string().min(1),
  authority: z.string().min(1).optional(),
  family: z.string().min(1).optional(),
  order: z.string().min(1),
  worms: verdictSchema,
  /** Only where the two lists do not agree. */
  itis: verdictSchema.optional(),
});
type Species = z.output<typeof speciesSchema>;
const fieldsSchema = speciesSchema.omit({ worms: true, itis: true }).extend({
  key: z.string().min(1),
  /** Whose word this record is. */
  list: z.enum(['worms', 'itis']),
  says: z.string().min(1),
  updated: z.iso.date().nullable(),
});
/** By the number of the species in the first list. */
const speciesOf = (item: RawItem) =>
  z.record(z.string(), speciesSchema).parse(JSON.parse(item.body));

const recordOf = (key: string, species: Species, list: List): ParsedRecord[] => {
  const { worms, itis, ...about } = species;
  const verdict = { worms, itis }[list];
  if (!verdict) return [];
  return [
    {
      native_id: `${key}/${list}`,
      url: LISTS[list].urlOf(verdict.id),
      title: `Is the ${species.kind} ${species.name} a species of its own?`,
      fields: { ...about, key, list, says: verdict.says, updated: verdict.updated ?? null },
    },
  ];
};

function verdictOf(says: string) {
  if (says === 'species') return { value: 'confirmed', original_word: 'Species' };
  if (says === 'doubtful') return { value: 'stated_open', original_word: 'Doubtful' };
  return { value: 'refuted', original_word: `Part of ${says}` };
}

/** Animals of the sea that two lists do not agree on, or that the register itself doubts. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: (item) =>
    Object.entries(speciesOf(item)).flatMap(([key, species]) => [
      ...recordOf(key, species, 'worms'),
      ...recordOf(key, species, 'itis'),
    ]),

  emit(record): FactsInput {
    const { key, name, kind, authority, family, order, list, says, updated } = fieldsSchema.parse(
      record.fields,
    );
    const body = `The ${kind} ${name} is a species of its own and not part of another species.`;
    const actor = nameActor(LISTS[list].name, 'organization');
    return {
      page: {
        key: `animal-species:marine-${key}`,
        title: record.title ?? name,
        names: [name],
        label: 'The species',
        subfields: ['own:marine-life'],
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
              { name: 'Family', value: family ? `${family}, ${order}` : order },
              ...(authority ? [{ name: 'First described', value: authority }] : []),
            ],
          },
          license_spdx: manifest.license.spdx,
        },
      ],
      actors: [actor],
      positions: [
        {
          statement_key: 'species',
          tier: 'empirical',
          ...verdictOf(says),
          source_url: record.url,
          asserted_at: updated,
          said_by: actor.id,
        },
      ],
    };
  },

  shapeOf: (item) => Object.values(speciesOf(item)),
  guards: { minRecords: 5000, maxChangePct: 10, maxGonePct: 5 },
});

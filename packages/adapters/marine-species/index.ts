import {
  animalNameKey,
  defineAdapter,
  type FactsInput,
  type ParsedRecord,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/** The words of the register for a name that is not simply another name for something else. */
const STATUSES = {
  accepted: { value: 'confirmed', word: 'Accepted' },
  'taxon inquirendum': { value: 'stated_open', word: 'Under inquiry (taxon inquirendum)' },
  uncertain: { value: 'stated_open', word: 'Uncertain' },
  'nomen dubium': { value: 'disputed', word: 'Doubtful name (nomen dubium)' },
} as const;

const speciesSchema = z.strictObject({
  /** The scientific name. */
  name: z.string().min(1),
  kind: z.enum(['shark', 'ray', 'ghost shark', 'cephalopod']),
  authority: z.string().min(1),
  family: z.string().min(1),
  order: z.string().min(1),
  status: z.string(),
  /** Why the name is in doubt, in the words of the editors. */
  reason: z.string().min(1).optional(),
  updated: z.iso.date(),
});
type Species = z.output<typeof speciesSchema>;
const fieldsSchema = speciesSchema.extend({ key: z.string().min(1) });
const speciesOf = (item: RawItem) =>
  z.record(z.string().regex(/^\d+$/), speciesSchema).parse(JSON.parse(item.body));

/** What lists of animals share for one animal. Null for a species without a year. */
function sharedKeyOf({ name, authority, family }: Species): string | null {
  const [, author = '', year = ''] = /^(.*?),? (\d{4})$/.exec(authority.replace(/[()]/g, '')) ?? [];
  return animalNameKey({ epithet: name.split(' ').at(-1) ?? '', author, year, family });
}

/** Species of one family are in one file, so a key that two of them have shows up here. */
function parseSpecies(item: RawItem): ParsedRecord[] {
  const all = Object.entries(speciesOf(item)).map(([id, species]) => ({
    id,
    species,
    key: sharedKeyOf(species),
  }));
  const uses = new Map<string | null, number>();
  for (const { key } of all) uses.set(key, (uses.get(key) ?? 0) + 1);
  return all.map(({ id, species, key }) => ({
    native_id: id,
    url: `https://www.marinespecies.org/aphia.php?p=taxdetails&id=${id}`,
    title: `Is the ${species.kind} ${species.name} a species of its own?`,
    fields: { ...species, key: key && uses.get(key) === 1 ? key : `marine-${id}` },
  }));
}

/** Which sharks, rays, squids and octopuses are species of their own. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',
  parse: parseSpecies,

  emit(record): FactsInput {
    const { key, name, kind, authority, family, order, status, reason, updated } =
      fieldsSchema.parse(record.fields);
    const { value, word } = readStatus(STATUSES, status);
    const body = `The ${kind} ${name} is a species of its own and not part of another species.`;
    return {
      page: {
        key: `animal-species:${key}`,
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
              { name: 'Family', value: `${family}, ${order}` },
              { name: 'First described', value: authority.replace(/^\((.*)\)$/, '$1') },
              ...(reason ? [{ name: 'Note by the register', value: reason }] : []),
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
          asserted_at: updated,
        },
      ],
    };
  },

  shapeOf: (item) => Object.values(speciesOf(item)),
  guards: { minRecords: 2000, maxChangePct: 10, maxGonePct: 5 },
});

import {
  animalNameKey,
  defineAdapter,
  type FactsInput,
  nameActor,
  type ParsedRecord,
  type RawItem,
} from '@whatssettled/adapter-kit';
import { slugify } from '@whatssettled/core';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const URL = 'https://www.worldbirdnames.org/new/ioc-lists/master-list-2/';

/** The four lists of the world's birds, in the order of `lists` below. */
const LISTS = [
  'IOC World Bird List',
  'AviList',
  'Clements Checklist',
  'BirdLife International',
] as const;

const SPECIES = 'species';
const birdSchema = z.strictObject({
  /** The scientific name. */
  name: z.string().min(1),
  english: z.string().min(1).optional(),
  authority: z.string().min(1).optional(),
  family: z.string().min(1),
  order: z.string().min(1),
  /** "species", the species that it is a part of, or nothing where a list leaves it out. */
  lists: z.array(z.string()).length(LISTS.length),
  /** Why the IOC treats it as it does, for birds that the lists do not agree on. */
  note: z.string().optional(),
});
type Bird = z.output<typeof birdSchema>;
const fieldsSchema = birdSchema.extend({
  key: z.string().min(1),
  /** Whose word this record is. */
  list: z.enum(LISTS),
});
const birdsOf = (item: RawItem) => z.record(z.string(), birdSchema).parse(JSON.parse(item.body));

/** What lists of animals share for one animal. Null for a bird without an author or a year. */
function sharedKeyOf({ name, authority = '', family }: Bird): string | null {
  const [, author = '', year = ''] = /^(.*?),? (\d{4})$/.exec(authority.replace(/[()]/g, '')) ?? [];
  return animalNameKey({ epithet: name.split(' ').at(-1) ?? '', author, year, family });
}

/** Birds of one family are in one file, so a key that two of them have shows up here. */
function parseBirds(item: RawItem): ParsedRecord[] {
  const birds = Object.entries(birdsOf(item)).map(([id, bird]) => ({
    id,
    bird,
    key: sharedKeyOf(bird),
  }));
  const uses = new Map<string | null, number>();
  for (const { key } of birds) uses.set(key, (uses.get(key) ?? 0) + 1);
  return birds.flatMap(({ id, bird, key }) => {
    // One record speaks for all where they agree, which is for 15 birds of 16.
    const agree = bird.lists.every((word) => word === SPECIES);
    return (agree ? LISTS.slice(0, 1) : LISTS).map((list) => ({
      native_id: `${id}/${slugify(list)}`,
      url: URL,
      title: `Is ${bird.english ? `the ${bird.english}` : bird.name} a species of its own?`,
      fields: { ...bird, list, key: key && uses.get(key) === 1 ? key : `bird-${id}` },
    }));
  });
}

function verdictOf(word: string) {
  if (word === SPECIES) return { value: 'confirmed', word: 'Species' };
  return { value: 'refuted', word: word ? `Part of ${word}` : 'Not listed as a species' };
}

/** Which birds are species of their own, where the four lists of all birds can disagree. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse: parseBirds,

  emit(record): FactsInput {
    const { key, list, lists, name, english, authority, family, order, note } = fieldsSchema.parse(
      record.fields,
    );
    const body = `${english ? `The ${english} (${name})` : name} is a species of its own and not part of another species.`;
    const actor = nameActor(list, 'organization');
    const { value, word } = verdictOf(lists[LISTS.indexOf(list)] ?? '');
    const agree = lists.every((each) => each === SPECIES);
    return {
      page: {
        key: `animal-species:${key}`,
        title: record.title ?? name,
        names: english ? [english, name] : [name],
        label: 'The species',
        subfields: ['own:birds'],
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
              ...(authority ? [{ name: 'First described', value: authority }] : []),
              ...(agree ? [{ name: 'Also a species in', value: LISTS.slice(1).join(', ') }] : []),
              ...(note ? [{ name: 'Note by the IOC World Bird List', value: note }] : []),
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
          value,
          original_word: word,
          source_url: record.url,
          asserted_at: null,
          said_by: actor.id,
        },
      ],
    };
  },

  shapeOf: (item) => Object.values(birdsOf(item)),
  guards: { minRecords: 13_000, maxChangePct: 10, maxGonePct: 5 },
});

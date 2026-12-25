import {
  animalNameKey,
  defineAdapter,
  fetchJsonApi,
  type ParsedRecord,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

const nameSchema = z.object({
  tsn: z.string(),
  nameWOInd: z.string(),
  taxonAuthor: z.string().optional(),
  usage: z.string(),
  acceptedTSN: z.array(z.string()).default([]),
  updateDate: z.string(),
  rank: z.enum(['Species', 'Subspecies']),
  hierarchySoFarWRanks: z.array(z.string()).default([]),
});
type Name = z.output<typeof nameSchema>;
const answerSchema = z.object({
  response: z.object({ numFound: z.number(), docs: z.array(nameSchema) }),
});

const fieldsSchema = z.object({
  status: z.string(),
  /** The species it belongs to in this list, or null when it is one itself. */
  part_of: z.string().nullable(),
  updated: z.iso.date(),
});

/** What a name can be here, put together from its usage and its rank. */
const STATUSES = { species: 'confirmed', subspecies: 'refuted', synonym: 'refuted' } as const;

/** Whether a name is in use. Any other word stops the run. */
const USAGE = { valid: true, invalid: false } as const;

const namesIn = (item: RawItem) => answerSchema.parse(JSON.parse(item.body)).response;

/** "Giraffa giraffa" for the species and for each of its subspecies. */
const speciesOf = (name: string) => name.split(' ').slice(0, 2).join(' ');

function keyOf(name: Name): string | null {
  const [, author = '', year = ''] =
    /^\(?(.*?),?\s*(\d{4})\b/.exec(name.taxonAuthor?.trim() ?? '') ?? [];
  const [, family = ''] = /\$Family:(\w+)/.exec(name.hierarchySoFarWRanks[0] ?? '') ?? [];
  return animalNameKey({
    epithet: name.nameWOInd.split(' ').at(-1) ?? '',
    author,
    year,
    family,
  });
}

/**
 * What the list makes of one animal, from every name it has for it. Null when the
 * names lead to different species, because then we cannot tell which one is meant.
 */
function judge(names: readonly Name[], byTsn: ReadonlyMap<string, Name>) {
  const found = names.flatMap((name) => {
    const current = readStatus(USAGE, name.usage) ? name : byTsn.get(name.acceptedTSN[0] ?? '');
    return current ? [{ name, current }] : [];
  });
  const species = new Set(found.map(({ current }) => speciesOf(current.nameWOInd)));
  const [target] = species;
  if (target === undefined || species.size > 1) return null;

  const inUse = found.filter(({ name, current }) => name === current);
  const own = inUse.find(({ name }) => name.rank === 'Species');
  const chosen = own ?? inUse[0] ?? found.toSorted((a, b) => (a.name.tsn < b.name.tsn ? -1 : 1))[0];
  if (!chosen) return null;
  const status = own ? 'species' : inUse.length > 0 ? 'subspecies' : 'synonym';
  return { status, part_of: own ? null : target, name: chosen.name } as const;
}

function parseNames(item: RawItem): ParsedRecord[] {
  const { docs } = namesIn(item);
  const byTsn = new Map(docs.map((name) => [name.tsn, name]));
  const wanted = new Set((item.context.names ?? '').split(' '));
  const groups = new Map<string, Name[]>();
  for (const name of docs) {
    const key = keyOf(name);
    if (key !== null && wanted.has(key)) groups.set(key, [...(groups.get(key) ?? []), name]);
  }
  return [...groups].flatMap(([key, names]) => {
    const judged = judge(names, byTsn);
    if (!judged) return [];
    const { status, part_of, name } = judged;
    // The same animal under a respelled name. Whether it is a species is not in doubt here.
    const target = animalKeyOfTarget(part_of, docs);
    if (status === 'synonym' && target === key) return [];
    return [
      {
        native_id: key,
        url: `https://www.itis.gov/servlet/SingleRpt/SingleRpt?search_topic=TSN&search_value=${name.tsn}`,
        title: name.nameWOInd,
        fields: { status, part_of, updated: name.updateDate.slice(0, 10) },
      },
    ];
  });
}

function animalKeyOfTarget(species: string | null, docs: readonly Name[]): string | null {
  const target = docs.find((name) => name.nameWOInd === species && name.usage === 'valid');
  return target ? keyOf(target) : null;
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '2',

  // Which names to look for changes on our side, so there is nothing to compare.
  probe: async () => null,
  async *fetch({ http, known }) {
    for await (const item of fetchJsonApi(manifest.api, http)) {
      const { numFound, docs } = namesIn(item);
      if (docs.length !== numFound) {
        throw new Error(`ITIS sent ${docs.length} of ${numFound} names`);
      }
      yield { ...item, name: 'mammals.json', context: { names: known('animal-name').join(' ') } };
    }
  },
  parse: parseNames,

  emit(record) {
    const { status, part_of, updated } = fieldsSchema.parse(record.fields);
    const value = readStatus(STATUSES, status);
    const names: Record<keyof typeof STATUSES, string> = {
      species: 'Valid species',
      subspecies: `Subspecies of ${part_of}`,
      synonym: `Another name for ${part_of}`,
    };
    const name = record.title ?? record.native_id;
    const text = `${name} is a species of its own.`;
    return {
      page: {
        key: `animal-species:${record.native_id}`,
        title: `Is ${name} a species of its own?`,
        names: [name],
        label: 'The species',
        subfields: ['own:species'],
        opens: false,
      },
      statements: [
        {
          key: 'species',
          role: 'main',
          label: 'The species',
          kind: 'natural',
          language: 'en',
          body: text,
          identity_text: text,
          lean_name: null,
          context_json: {},
          license_spdx: manifest.license.spdx,
        },
      ],
      positions: [
        {
          statement_key: 'species',
          tier: 'empirical',
          value,
          original_word: names[status as keyof typeof STATUSES],
          source_url: record.url,
          asserted_at: updated,
        },
      ],
      refs: [{ scheme: 'animal-name', value: record.native_id, relation: 'same' }],
    };
  },

  shapeOf: (item) => namesIn(item).docs,
  guards: { minRecords: 4000, maxChangePct: 10, maxGonePct: 10 },
});

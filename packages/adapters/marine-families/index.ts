import {
  defineAdapter,
  type FetchContext,
  type HttpClient,
  listedFacts,
  type RawItem,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/** GBIF gives at most this many entries or counts at a time. */
const PAGE = 1000;
const COUNTS = 5000;

const TAXON_ID = /^urn:lsid:marinespecies\.org:taxname:(\d+)$/;

const familySchema = z.object({
  key: z.number().int(),
  /** Missing for a place holder such as "Gastropoda incertae sedis", which is no family. */
  canonicalName: z.string().optional(),
  taxonID: z.string().regex(TAXON_ID),
  order: z.string().optional(),
  class: z.string().optional(),
  phylum: z.string().optional(),
  vernacularNames: z
    .array(z.object({ vernacularName: z.string(), language: z.string().optional() }))
    .default([]),
});
const doubtSchema = z.object({
  scientificName: z.string().min(1),
  taxonID: z.string().regex(TAXON_ID),
  taxonomicStatus: z.enum(['ACCEPTED', 'DOUBTFUL']),
  familyKey: z.number().int().optional(),
});
const pageOf = <T extends z.ZodType>(entry: T) =>
  z.object({ count: z.number(), endOfRecords: z.boolean(), results: z.array(entry) });
const countsSchema = z.object({
  facets: z.tuple([
    z.object({ counts: z.array(z.object({ name: z.string(), count: z.number().int() })) }),
  ]),
});

/** What `fetch` puts together from the answers of GBIF. */
const registerSchema = z.object({
  families: z.array(familySchema).min(1),
  /** How many species each family has, by the number of the family in GBIF. */
  species: z.record(z.string(), z.number().int()),
  doubts: z.array(doubtSchema),
});

const fieldsSchema = z.object({
  order: z.string(),
  class: z.string(),
  phylum: z.string(),
  common: z.string().nullable(),
  /** The species that nobody doubts. */
  accepted: z.number().int().nonnegative(),
  /** Names that may never be matched to a real species, and those still being studied. */
  unclear: z.array(z.object({ name: z.string(), id: z.string() })),
  studied: z.array(z.object({ name: z.string(), id: z.string() })),
});

type Query = Readonly<Record<string, string | number>>;

async function ask<T>(http: HttpClient, schema: z.ZodType<T>, query: Query): Promise<T> {
  const url = new URL(manifest.api.path, manifest.api.baseUrl);
  for (const [name, value] of Object.entries({ ...manifest.api.query, ...query })) {
    url.searchParams.set(name, String(value));
  }
  const { body } = await http.get(url.href);
  return schema.parse(JSON.parse(body));
}

async function readAll<T extends z.ZodType>(
  http: HttpClient,
  entry: T,
  query: Query,
): Promise<z.output<T>[]> {
  const found: z.output<T>[] = [];
  for (;;) {
    const page = await ask(http, pageOf(entry), { ...query, limit: PAGE, offset: found.length });
    found.push(...page.results);
    if (page.endOfRecords) return found;
    if (page.results.length === 0) throw new Error('GBIF sent an empty page before the last one');
  }
}

/** How many species are below each group of a phylum. Reading all species would take hours. */
async function countSpecies(http: HttpClient, phylum: number): Promise<[string, number][]> {
  const counts: [string, number][] = [];
  for (const status of ['ACCEPTED', 'DOUBTFUL']) {
    for (let offset = 0; ; offset += COUNTS) {
      const { facets } = await ask(http, countsSchema, {
        highertaxonKey: phylum,
        rank: 'SPECIES',
        status,
        limit: 0,
        facet: 'higherTaxonKey',
        facetLimit: COUNTS,
        facetOffset: offset,
      });
      counts.push(...facets[0].counts.map(({ name, count }) => [name, count] as [string, number]));
      if (facets[0].counts.length < COUNTS) break;
    }
  }
  return counts;
}

const idOf = (taxonId: string) => TAXON_ID.exec(taxonId)?.[1] ?? '';
const registerOf = (item: RawItem) => registerSchema.parse(JSON.parse(item.body));
const species = (count: number) => `${count.toLocaleString('en-US')} species`;
const names = (count: number) =>
  `${count.toLocaleString('en-US')} ${count === 1 ? 'name' : 'names'}`;

/**
 * The World Register of Marine Species, with a page for each family. Its terms do not let
 * anyone pass on the whole register, so a page counts the species and names only those in doubt.
 */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  probe: async () => null,
  async *fetch({ http }: FetchContext): AsyncIterable<RawItem> {
    const families = await readAll(http, familySchema, { rank: 'FAMILY', status: 'ACCEPTED' });
    // Of the accepted names, only some are in doubt. A name whose status is in doubt always is.
    const doubts = [
      ...(await readAll(http, doubtSchema, {
        rank: 'SPECIES',
        status: 'ACCEPTED',
        nomenclaturalStatus: 'DOUBTFUL',
      })),
      ...(await readAll(http, doubtSchema, { rank: 'SPECIES', status: 'DOUBTFUL' })),
    ];
    const phyla = await readAll(http, z.object({ key: z.number().int() }), {
      rank: 'PHYLUM',
      status: 'ACCEPTED',
    });
    const known = new Set(families.map(({ key }) => String(key)));
    const found: Record<string, number> = {};
    for (const { key } of phyla) {
      for (const [group, count] of await countSpecies(http, key)) {
        if (known.has(group)) found[group] = (found[group] ?? 0) + count;
      }
    }
    yield {
      name: 'families.json',
      url: manifest.homeUrl,
      body: JSON.stringify({ families, species: found, doubts }),
      context: {},
    };
  },

  parse(item) {
    const register = registerOf(item);
    const doubts = new Map<number | undefined, z.output<typeof doubtSchema>[]>();
    for (const doubt of register.doubts) {
      const ofFamily = doubts.get(doubt.familyKey) ?? [];
      doubts.set(doubt.familyKey, [...ofFamily, doubt]);
    }
    return register.families.flatMap((family) => {
      const total = register.species[family.key] ?? 0;
      const inDoubt = (doubts.get(family.key) ?? [])
        .map(({ scientificName, taxonID, taxonomicStatus }) => ({
          name: scientificName,
          id: idOf(taxonID),
          status: taxonomicStatus,
        }))
        .sort((a, b) => (a.name < b.name ? -1 : 1));
      if (!family.canonicalName || total === 0) return [];
      const withStatus = (status: 'ACCEPTED' | 'DOUBTFUL') =>
        inDoubt.filter((each) => each.status === status).map(({ name, id }) => ({ name, id }));
      const id = idOf(family.taxonID);
      return [
        {
          native_id: id,
          url: `https://www.marinespecies.org/aphia.php?p=taxdetails&id=${id}`,
          title: family.canonicalName,
          fields: {
            order: family.order ?? '',
            class: family.class ?? '',
            phylum: family.phylum ?? '',
            common:
              family.vernacularNames.find(({ language }) => language === 'eng')?.vernacularName ??
              null,
            accepted: Math.max(0, total - inDoubt.length),
            unclear: withStatus('DOUBTFUL'),
            studied: withStatus('ACCEPTED'),
          },
        },
      ];
    });
  },

  emit(record) {
    const { accepted, common, studied, unclear, ...groups } = fieldsSchema.parse(record.fields);
    const name = record.title ?? '';
    const inDoubt = unclear.length + studied.length;
    const list = (title: string, found: typeof unclear) =>
      found.length === 0
        ? []
        : [
            {
              name: `${title}: ${names(found.length)}`,
              entries: found.map(({ name: species, id }) => ({ name: species, at: id })),
            },
          ];
    return listedFacts({
      key: `marine-family:${record.native_id}`,
      title: `Which marine species are in the family ${name}${common ? ` (${common})` : ''}?`,
      names: [name, ...(common ? [common] : [])],
      label: 'The species',
      question: null,
      subfield: 'own:marine-life',
      tier: 'empirical',
      value: inDoubt === 0 ? 'solved_unspecified' : 'partly_settled',
      word: `${species(accepted)} accepted, ${inDoubt === 0 ? 'none' : names(inDoubt)} in doubt`,
      url: record.url,
      article: record.url,
      facts: [
        { name: 'Species that nobody doubts', value: accepted.toLocaleString('en-US') },
        ...Object.entries({ Order: groups.order, Class: groups.class, Phylum: groups.phylum })
          .filter(([, value]) => value !== '')
          .map(([group, value]) => ({ name: group, value })),
      ],
      topic: {
        title: 'Names in doubt',
        note: 'The register has the full list of species.',
        base: 'https://www.marinespecies.org/aphia.php?p=taxdetails&id=',
        findable: true,
        lists: [
          ...list('Nobody can tell which species is meant', unclear),
          ...list('Experts still have to look into it', studied),
        ],
      },
    });
  },

  shapeOf(item) {
    const { families, species: counts, doubts } = registerOf(item);
    return [families[0], doubts[0], Object.values(counts)[0]];
  },
  guards: { minRecords: 5500, maxChangePct: 5, maxGonePct: 5 },
});

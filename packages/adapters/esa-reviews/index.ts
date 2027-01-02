import {
  defineAdapter,
  type HttpClient,
  listedFacts,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest, PETITIONS_URL, SPECIES_URL } from './manifest.ts';

const speciesRow = z.tuple([
  z.string(),
  z.object({ value: z.string().min(1), url: z.url() }),
  z.string(),
  z.string().nullable(),
  z.string().nullable(),
  z.string(),
  z.number().int(),
]);
const COLUMNS = 'cn,sn,status,desc,listing_date,gn,id';
const speciesSchema = z.object({
  meta: z.object({ columns: z.array(z.object({ id: z.string() })) }),
  data: z.array(speciesRow),
});

const PETITION_COLUMNS = ['Petition Title', 'Requested Action', 'Petition Finding(s)'] as const;
const petitionsSchema = z.object({
  metadata: z.object({ columns: z.array(z.object({ title: z.string() })) }),
  data: z.array(z.array(z.unknown())),
});
const petitionSchema = z.object({
  title: z.string(),
  asks: z.array(z.string()),
  findings: z.array(z.string()),
});
type Petition = z.output<typeof petitionSchema>;
const bodySchema = z.object({
  species: z.array(speciesRow),
  petitions: z.array(petitionSchema),
});

/** What each word of the service says about the need for protection. Null for no answer of its own. */
const STATUSES = {
  'Under Review': 'stated_open',
  Candidate: 'candidate',
  'Proposed Endangered': 'candidate',
  'Proposed Threatened': 'candidate',
  Endangered: 'confirmed',
  Threatened: 'confirmed',
  // Our short form of a petition that ended with "12m petition finding Not Warranted".
  'Not Warranted': 'not_replicated',
  'Not Listed': null,
  'Resolved Taxon': null,
  'Species of Concern': null,
  'Status Undefined': null,
  'Pre-Act Delisted Taxon': null,
  Recovery: null,
  Extinction: null,
  'Delist, Other': null,
  'Experimental Population, Non-Essential': null,
  'Similarity of Appearance (Threatened)': null,
  'Proposed Similarity of Appearance (Threatened)': null,
  'Original Data in Error - Act Amendment': null,
  'Original Data in Error - Erroneous Data': null,
  'Original Data in Error - New Information Discovered': null,
  'Original Data in Error - Not a listable entity': null,
  'Original Data in Error - Taxonomic Revision': null,
} as const;
const UNDECIDED = new Set(['stated_open', 'candidate']);
/** Words after which a refused petition still is the last word on a species. */
const STAYED_OFF = new Set([
  'Not Listed',
  'Resolved Taxon',
  'Species of Concern',
  'Status Undefined',
]);

const ANSWERS: Readonly<Record<string, string>> = {
  'Under Review': 'Not decided yet. A petition passed the first look, and the review goes on',
  Candidate: 'Probably. The service found enough to propose it, and other species go first',
  'Proposed Endangered': 'Probably. The service proposed to list it as endangered',
  'Proposed Threatened': 'Probably. The service proposed to list it as threatened',
  Endangered: 'Yes. It is listed as endangered',
  Threatened: 'Yes. It is listed as threatened',
  'Not Warranted': 'No. The service reviewed it and found that protection is not warranted',
};

const fieldsSchema = z.object({
  decided: z.iso.date().nullable(),
  group: z.string().min(1),
  name: z.string().min(1),
  species: z.string().min(1),
  status: z.string().min(1),
  /** The population, when it is not the whole species. */
  where: z.string().nullable(),
});

const clean = (name: string) =>
  name
    .replace(/\s*\([^)]*\)/g, '')
    .replaceAll("''", "'")
    .replaceAll('`', '‘')
    .replace(/\s+/g, ' ')
    .trim();
/** Longer descriptions list counties and rivers. */
const LONGEST_PLACE = 60;

function placeOf(desc: string | null): string | null {
  if (!desc?.trim() || /^\s*wherever found/i.test(desc)) return null;
  const near = /vicinity of the (.+? mountain ranges?)/.exec(desc)?.[1];
  const place =
    near ??
    desc
      .replace(/^\((.*)\)$/, '$1')
      .split(/:|(?<=[a-z])\./)[0]
      ?.replace(/\s*\([^)]*\)/g, '')
      .replace(/\b(?:Distinct Population Segment|DPS)\b/, 'population')
      .trim();
  return !place || place.length > LONGEST_PLACE ? 'one population' : place;
}

const keyOf = (species: string) => clean(species).toLowerCase();

/** "03-11-1967" and "03/11/1967". */
function dateOf(text: string | null | undefined): string | null {
  const [, month, day, year] = /(\d\d)[-/](\d\d)[-/](\d{4})/.exec(text ?? '') ?? [];
  return year ? `${year}-${month}-${day}` : null;
}

async function* fetchBoth(http: HttpClient): AsyncIterable<RawItem> {
  const species = speciesSchema.parse(JSON.parse((await http.get(SPECIES_URL)).body));
  const columns = species.meta.columns.map(({ id }) => id).join();
  if (columns !== COLUMNS) throw new Error(`The columns are now ${columns}`);
  const petitions = petitionsSchema.parse(JSON.parse((await http.get(PETITIONS_URL)).body));
  const names = petitions.metadata.columns.map(({ title }) => title);
  const [title, asks, findings] = PETITION_COLUMNS.map((column) => {
    const at = names.indexOf(column);
    if (at === -1) throw new Error(`The petitions have no column ${column}`);
    return at;
  }) as [number, number, number];
  yield {
    name: 'reviews.json',
    url: SPECIES_URL,
    // The petitioners are people, and nobody here needs their names.
    body: JSON.stringify({
      species: species.data,
      petitions: petitions.data.map((row) => ({
        title: row[title],
        asks: row[asks],
        findings: z
          .array(z.object({ name: z.string() }))
          .parse(row[findings])
          .map(({ name }) => name),
      })),
    }),
    context: {},
  };
}

/** A petition for a part of a species says nothing about the rest of it. */
const FOR_A_PART = /\b(?:DPS|population|pops?|stock|portion|species of|lower 48)\b/i;
const IS_FULL_REVIEW = /^12m petition finding (.+) on /;

/** The last petition to protect each whole species, by its scientific name in brackets. */
function petitionsBySpecies(petitions: readonly Petition[]): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const { title, asks, findings } of petitions) {
    const names = [...title.matchAll(/\(([^()]+)\)/g)].map(([, name = '']) => keyOf(name));
    if (!asks.some((ask) => ask.includes('Petitioned for Listing')) || FOR_A_PART.test(title))
      continue;
    for (const name of names) found.set(name, [...(found.get(name) ?? []), ...findings]);
  }
  return found;
}

/** The status that answers the question, and its day. Null when the service gives no answer. */
function decisionOn(
  status: string,
  listed: string | null,
  findings: readonly string[] | undefined,
): { status: string; decided: string | null } | null {
  const value = readStatus(STATUSES, status);
  if (value !== null && UNDECIDED.has(value)) return { status, decided: null };
  // Without a petition it is one more species on the list, and nobody asked.
  if (!findings) return null;
  if (value === 'confirmed') return { status, decided: dateOf(listed) };
  if (!STAYED_OFF.has(status)) return null;
  const last = findings
    .toSorted((a, b) => ((dateOf(a) ?? '9') < (dateOf(b) ?? '9') ? -1 : 1))
    .at(-1);
  return IS_FULL_REVIEW.exec(last ?? '')?.[1] === 'Not Warranted'
    ? { status: 'Not Warranted', decided: dateOf(last) }
    : null;
}

const bodyOf = (item: RawItem) => bodySchema.parse(JSON.parse(item.body));

/** Animals and plants that somebody asked the United States to protect, and what came of it. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  probe: async () => null,
  fetch: ({ http }) => fetchBoth(http),

  parse(item) {
    const { species: rows, petitions } = bodyOf(item);
    const asked = petitionsBySpecies(petitions);
    const entries = new Map<string, number>();
    for (const [, { value }] of rows)
      entries.set(keyOf(value), (entries.get(keyOf(value)) ?? 0) + 1);
    const named = new Map<string, number>();
    for (const [, species] of new Map(
      rows.map(([common, { value }]) => [clean(value), clean(common)]),
    ))
      named.set(species, (named.get(species) ?? 0) + 1);
    return rows.flatMap(([common, { value, url }, status, desc, listed, group, id]) => {
      // With several entries, such as one for each population, a petition does not say which it means.
      const findings = entries.get(keyOf(value)) === 1 ? asked.get(keyOf(value)) : undefined;
      const decision = decisionOn(status, listed, findings);
      if (!decision) return [];
      const species = clean(value);
      const name = /^No common name$|^\[/.test(common) ? species : clean(common);
      const where = placeOf(desc);
      // Several crayfish are "the Florida Cave crayfish".
      const which = [
        ...((named.get(name) ?? 0) > 1 && name !== species ? [species] : []),
        ...(where ? [where] : []),
      ].join(', ');
      const the = name === species || /s?'s? /.test(name) ? name : `the ${name}`;
      return [
        {
          native_id: String(id),
          url,
          title: `Does ${the}${which ? ` (${which})` : ''} need protection under the US Endangered Species Act?`,
          fields: { ...decision, group, name, species, where },
        },
      ];
    });
  },

  emit(record) {
    const { decided, group, name, species, status, where } = fieldsSchema.parse(record.fields);
    const value = readStatus(STATUSES, status);
    if (value === null) throw new Error(`${status} is no answer`);
    return listedFacts({
      key: `esa-review:${record.native_id}`,
      title: record.title ?? name,
      names: [...new Set([name, species])],
      label: 'The question',
      question: null,
      // Nature conservation.
      subfield: '2309',
      tier: 'empirical',
      value,
      word: status,
      url: record.url,
      article: record.url,
      on: decided,
      facts: [
        { name: 'The answer', value: ANSWERS[status] ?? status },
        { name: 'Scientific name', value: species },
        { name: 'Group', value: group },
        ...(where ? [{ name: 'Where', value: where }] : []),
        ...(decided ? [{ name: 'Decided', value: decided }] : []),
      ],
    });
  },

  shapeOf: (item) => bodyOf(item).species.slice(0, 20),
  guards: { minRecords: 450, maxChangePct: 10, maxGonePct: 5 },
});

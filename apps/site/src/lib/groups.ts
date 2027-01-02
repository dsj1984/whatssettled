import type { JsonObject, Problem } from '@whatssettled/core';
import { SERIES, type SeriesSlug } from '../explore/series.ts';
import type { SiteIndex } from './dataset.ts';
import { perIndex } from './per-index.ts';

/**
 * In a ring, a collection counts in small groups of related entries, such as the proteins of one
 * family. A group is one problem, and it is settled when all its entries are. What sorts them is
 * something they had from the start, and that tends to settle them together. It is never a word
 * about how settled they are, because the percentage would then be arranged and not measured.
 */

/** Smaller groups join the next wider one, so that single entries do not count as a problem each. */
export const LEAST_IN_GROUP = 5;

/** What a collection counts as when nothing we hold sorts its entries: at most this many problems. */
export const MOST_WITHOUT_GROUPS = 100;

/** What the sources hold about one entry of a collection. */
interface Facts {
  /** The ID in the first source that has it. */
  id: string;
  /** A field as text, from the first source that fills it in. Empty when none does. */
  text(name: string): string;
}

const before = (text: string, sign: string) => text.split(sign)[0]?.trim() ?? '';
const firstMatch = (text: string, pattern: RegExp) => pattern.exec(text)?.[1] ?? '';

/** The first step that a number stays below, in words. */
function step(value: string, steps: readonly number[], unit: string): string {
  if (value === '') return `unknown ${unit}`;
  const at = steps.find((each) => Number(value) < each);
  return at === undefined ? `more ${unit}` : `under ${at} ${unit}`;
}

/** "Peptidase C19 family, USP17 subfamily", and then "Peptidase C19 family". */
function families(name: string): string[] {
  const parts = name === '' ? [] : name.split(', ');
  return parts.map((_, i) => parts.slice(0, parts.length - i).join(', '));
}

/** 30 by 15 degrees of the sky, from a text such as "1.7° east, 52.7° south". */
function patchOfSky(position: string): string {
  const [, across, side, up, pole] =
    /^([\d.]+)° (east|west), ([\d.]+)° (north|south)$/.exec(position) ?? [];
  if (!across || !up) return '';
  const x = Math.floor((side === 'west' ? -Number(across) : Number(across)) / 30);
  const y = Math.floor((pole === 'south' ? -Number(up) : Number(up)) / 15);
  return `${x} ${y}`;
}

/** When each geologic period began, in millions of years. The chart rounds in the same places. */
const PERIODS = [2.6, 23.1, 66.1, 145.5, 201.5, 252, 299, 359.5, 420, 444, 487.5, 540] as const;

/** The kinds of mathematics that encryption rests on, which the lists spell in several ways. */
const HARD_PROBLEMS = ['lattice', 'code', 'multivariate', 'symmetric', 'isogen', 'mpc', 'hash'];

const NOT_METALS = ['H', 'B', 'C', 'N', 'O', 'F', 'P', 'S', 'Cl', 'Se', 'Br', 'Te', 'I'];

/** What makes a compound an oxide, a phosphate or an alloy: its elements that are not metals. */
function chemistryOf(formula: string): string {
  const elements = new Set(formula.match(/[A-Z][a-z]?/g));
  return NOT_METALS.filter((each) => elements.has(each)).join('') || 'only metals';
}

/** The chemistry that one lab tried, and how likely a computer had called it to form. */
export function materialKeys({ source, text }: Facts & { source: string }): string[] {
  const chemistry = text('kind') || text('structure') || chemistryOf(text('formula'));
  const kind = `${source}, ${chemistry}`;
  const score = text('efa') || text('deed');
  return [score && `${kind}, ${step(score, [50, 100, 150], 'points')}`, kind, source];
}

const INGREDIENTS: readonly (readonly [string, RegExp])[] = [
  ['enzyme', /ase\b/i],
  ['sweetener', /rebaudioside|stevi|sweet|erythritol|brazzein|monellin|thaumatin|glycoside/i],
  [
    'microbe',
    /\b(?:strain|spores?|cultures?|phages?|bacteriophages?|yeast|bacillus|lactobacillus)\b/i,
  ],
  [
    'oil or fat',
    /\b(?:oils?|fats?|acids?|sterols?|phytosterols?|\w*glycerides?|lecithin|esters?)\b/i,
  ],
  ['protein', /\b(?:protein|whey|milk|egg|collagen|peptides?)\b/i],
  ['sugar or fiber', /(?:ose|an|in)\b|saccharide|fib(?:er|re)|starch|gum\b/i],
  ['extract', /\b(?:extracts?|powder|flour|concentrate)\b/i],
];
const ingredientKind = (substance: string) =>
  INGREDIENTS.find(([, words]) => words.test(substance))?.[0] ?? 'other';

/** What sorts the entries of each collection, the narrowest first. */
const KEYS: Partial<Record<SeriesSlug, (facts: Facts) => string[]>> = {
  proteins: ({ text }) => [
    ...families(text('family')),
    `chromosome ${text('chromosome')}, ${step(text('length'), [150, 300, 600], 'amino acids')}`,
    `chromosome ${text('chromosome')}`,
  ],
  genes: ({ text }) => text('kinds').split('\n'),
  planets({ text }) {
    // Two lists name the same method in two ways.
    const found = `${before(text('method').replace('Primary ', ''), ',')} ${text('year')}`;
    return [`${found}, ${step(text('period_days'), [10, 100], 'days')}`, found, text('year')];
  },
  species: ({ text }) => [text('family'), text('order')],
  'gamma-rays': ({ text }) => [patchOfSky(text('position'))],
  // "2000 UK11" was found in the second half of October 2000.
  asteroids: ({ id }) => [firstMatch(id, /^(\d{4} [A-Z])/), firstMatch(id, /^(\d{4}) /)],
  enhancers: ({ text }) => [`chromosome ${text('chromosome')}`],
  ciphers: ({ text }) => [
    text('place').split(',').slice(0, 3).join(','),
    before(text('place'), ','),
  ],
  motifs: ({ text }) => [text('domain')],
  reruns: ({ text }) => [`${text('conference')} ${text('year')}`],
  // The first digits of its number are its region.
  volcanoes: ({ id }) => [id.slice(0, 3), id.slice(0, 2)],
  languages: ({ text }) => [text('area')],
  detections: ({ id }) => [firstMatch(id, /^[A-Z]+(\d{4})/), firstMatch(id, /^[A-Z]+(\d\d)/)],
  particles: ({ text }) => [text('group')],
  approvals: ({ text }) => [text('approved_on').slice(0, 4)],
  periods: ({ text }) => [before(text('places'), '\n')],
  schemes({ text }) {
    const kind = (text('category') || text('family')).toLowerCase();
    return [HARD_PROBLEMS.find((each) => kind.includes(each)) ?? (kind || 'in use today')];
  },
  crystals: ({ text }) => [text('authors'), text('year')],
  ages: ({ text }) => [
    `period ${PERIODS.findIndex((start) => Number.parseFloat(text('starts')) <= start)}`,
  ],
  'cell-genes': ({ text }) => [text('needed')],
  // The kind of animal, and the decade when it was last seen.
  'lost-species': ({ text }) => [`${text('kind')}, ${text('last_seen').slice(0, 3)}`, text('kind')],
  faults: ({ text }) => [
    `${before(text('places'), '\n')}, ${text('sense')}`,
    before(text('places'), '\n'),
  ],
  // Half a century of one country, then the country.
  tsunamis: ({ text }) => [
    `${text('country')}, ${Math.floor(Number(text('year')) / 50)}`,
    text('country'),
  ],
  craters: ({ text }) => [text('country')],
  films: ({ text }) => [text('year').slice(0, 3)],
  // By the century of the report.
  islands: ({ text }) => [text('year').slice(0, -2)],
  // By their chemistry and structure: "7.BC", and then "7.B" and "7".
  minerals: ({ text }) => [
    text('code').slice(0, 4),
    text('code').slice(0, 3),
    before(text('code'), '.'),
  ],
  'solar-cells': ({ text }) => [text('topic')],
  // By the first of the two solids.
  'solid-reactions': ({ text }) => [text('topic')],
  // The effect, such as "maintenance of normal bones", then the food.
  'health-claims': ({ text }) => [text('effect').toLowerCase(), text('food').toLowerCase()],
  'eu-drugs': ({ text }) => [text('year')],
  // What the change does to the protein of one gene, then the gene.
  variants: ({ text }) => [`${text('gene')}, ${text('kind')}`, text('gene')],
  birds: ({ text }) => [text('family'), text('order')],
  'marine-species': ({ text }) => [text('family'), text('order')],
  programs: ({ text }) => [`${text('review')}, ${text('outcome')}`, text('review')],
  'crime-programs': ({ text }) => [text('subject')],
  // "Birds: power lines and electricity pylons", then the chapter.
  'wildlife-actions': ({ text }) => [text('topic'), before(text('topic'), ':')],
  'job-programs': ({ text }) => [`${text('subject')}, ${text('outcome')}`, text('subject')],
  'family-programs': ({ text }) => [text('subject')],
  // By the year of the accident, which ends its ID, and then by the decade.
  accidents: ({ id }) => [firstMatch(id, /(\d{4})$/), firstMatch(id, /(\d{3})\d$/)],
  // What failed, such as "Railroads", by the decade of the report.
  investigations: ({ text }) => [`${text('topic')}, ${text('decided').slice(0, 3)}`, text('topic')],
  paintings: ({ text }) => [`${text('museum')}, ${text('culture')}`, text('museum')],
  // The two libraries name the family, or else who sent it in and the kind of mathematics.
  plans({ text }) {
    const family = text('group') || text('application');
    const kind = text('submitter') || text('kind');
    const size = step(text('variables'), [100, 1000, 10_000], 'choices');
    return [family && `${family}, ${size}`, family, `${kind}, ${size}`, kind];
  },
  // Schedules for as many jobs are about as hard.
  schedules: ({ text }) => [`${text('family')}, ${text('jobs')} jobs`, text('family')],
  tours: ({ text }) => [
    `${text('kind')}, ${step(text('stops'), [1000, 10_000, 100_000], 'stops')}`,
    text('kind'),
  ],
  // The signature and both kinds of genus limit how few passes can undo a knot.
  knots({ text }) {
    const [crossings, signature] = [`${text('crossings')} crossings`, text('signature')];
    const genus = `${crossings}, signature ${signature}, genus ${text('genus')}`;
    return [
      `${genus}, in four dimensions ${text('slice_genus')}`,
      genus,
      `${crossings}, signature ${signature}`,
      crossings,
    ];
  },
  'exact-numbers': ({ text }) => [
    `${text('kind')}, ${step(text('size'), [5, 10, 20], 'in size')}`,
    text('kind'),
  ],
  'grammar-questions': ({ text }) => [text('subject')],
  // A part of the library, such as "Topology/Compactness". Deeper folders are too narrow.
  'proof-topics': ({ text }) => {
    const [area = '', part] = text('folder').split('/');
    return [part ? `${area}/${part}` : area, area];
  },
  // The kind of disease, the narrowest first. Without one, by how it runs in families.
  'rare-diseases': ({ text }) => [...text('kinds').split('\n'), text('inheritance')],
  // The composer that the manuscripts name, with voices, keyboard or other instruments.
  'music-manuscripts': ({ text }) => [text('topic')],
  wrecks: ({ text }) => [text('topic')],
  'dated-manuscripts': ({ text }) => [text('topic')],
  // By river basin.
  'english-waters': ({ text }) => [text('group')],
  'marine-families': ({ text }) => [text('order'), text('class'), text('phylum')],
  // "j60-9": the settings go round in fours, from scarce workers to plenty. In "j120" in fives.
  projects({ id }) {
    const [jobs = '', settings] = id.split('-');
    return [`${jobs}, supply ${Number(settings) % (jobs === 'j120' ? 5 : 4)}`, jobs];
  },
  layouts: ({ text }) => [text('family')],
  // The machines, such as "P" for equal ones, and what the schedule should keep low.
  'schedule-rules': ({ text }) => [
    `${text('machines').charAt(0)}, ${text('goal')}`,
    `goal ${text('goal')}`,
  ],
  // What the drug is for, then its part of medicine.
  'liver-harm': ({ text }) => [`${text('group')}, ${text('use')}`, text('group')],
  recoveries: ({ text }) => [text('group')],
  // The part of the world, and the decade in which it began, from an ID such as "218-1-1948".
  wars: ({ id, text }) => [`${text('topic')}, ${firstMatch(id, /-(\d{3})\d$/)}`, text('topic')],
  // What it is about, by the decade of the rating.
  'bank-projects': ({ text }) => [
    `${text('topic')}, ${text('decided').slice(0, 3)}`,
    text('topic'),
  ],
  // By the month of the decision, because the Court gives no subjects.
  'court-cases': ({ text }) => [text('decided').slice(0, 7), 'not decided'],
  // The device, and the year in which its recall began.
  'device-recalls': ({ text }) => [text('device').toLowerCase(), text('started').slice(0, 4)],
  'food-ingredients': ({ text }) => [ingredientKind(text('substance'))],
  // The fishery plan in the US, and the kind of fish in Europe.
  'fish-stocks': ({ text }) => [text('plan') || text('species')],
  'slow-decays': ({ text }) => [text('element')],
  'competition-cases': ({ text }) => [`${text('kind')}, ${text('sector')}`, text('kind')],
};

/** Each source record as it is now. A position keeps the version it was read from. */
const newestVersions = perIndex((index) => {
  const newest = new Map<string, { observed_at: string; fields_json: JsonObject }>();
  for (const version of index.data.source_record_versions) {
    const known = newest.get(version.source_record_id);
    if (!known || known.observed_at <= version.observed_at)
      newest.set(version.source_record_id, version);
  }
  return newest;
});

function factsOf(index: SiteIndex, problem: Problem): Facts & { source: string } {
  const versions = (index.statementsByProblem.get(problem.id) ?? []).flatMap(({ id }) =>
    [
      ...(index.positionsByStatement.get(id) ?? []),
      ...(index.versionsByStatement.get(id) ?? []),
    ].map((row) => row.source_record_version_id ?? ''),
  );
  const records = [
    ...new Set(versions.flatMap((id) => index.recordVersions.get(id)?.source_record_id ?? [])),
  ];
  const fields = records.flatMap((id) => {
    const version = newestVersions(index).get(id);
    return version ? [version.fields_json] : [];
  });
  const [first = ''] = records;
  return {
    source: before(first, ':'),
    id: first.slice(first.indexOf(':') + 1),
    text(name) {
      const values = fields.map((each) => each[name] ?? '');
      const value = values.find((each) => each !== '' && String(each) !== '') ?? '';
      return Array.isArray(value) ? value.join('\n') : String(value);
    },
  };
}

/** For each entry, the narrowest of its keys that enough others share. The rest are one group. */
export function sortIntoGroups(keys: readonly (readonly string[])[]): string[] {
  const at = keys.map(() => 0);
  const keyOf = (i: number) => keys[i]?.[at[i] ?? 0];
  for (let isMoving = true; isMoving; ) {
    const sizes = new Map<string, number>();
    for (const i of at.keys()) {
      const key = keyOf(i);
      if (key !== undefined) sizes.set(key, (sizes.get(key) ?? 0) + 1);
    }
    isMoving = false;
    for (const i of at.keys()) {
      const key = keyOf(i);
      if (key === undefined || (sizes.get(key) ?? 0) >= LEAST_IN_GROUP) continue;
      at[i] = (at[i] ?? 0) + 1;
      isMoving = true;
    }
  }
  return keys.map((_, i) => keyOf(i) ?? 'the rest');
}

/**
 * The group of each entry of one collection, or null when we hold nothing to sort them by.
 * `series` is the place of the collection as `seriesOf` gives it.
 */
export function groupsOf(
  index: SiteIndex,
  series: number,
  entries: readonly Problem[],
): string[] | null {
  const slug = SERIES[series - 1]?.slug;
  if (!slug) return null;
  const facts = entries.map((problem) => factsOf(index, problem));
  const keysOf = slug === 'materials' ? materialKeys : KEYS[slug];
  if (!keysOf) return null;
  const groups = sortIntoGroups(facts.map((each) => keysOf(each).filter((key) => key !== '')));
  return groups.map((group) => `${slug}: ${group}`);
}

import { type Problem, problemPath } from '@whatssettled/core';
import { z } from 'zod';
import { type EvidenceFile, toGaps } from '../explore/files.ts';
import { EVERYTHING, hrefOf } from '../explore/state.ts';
import { must, type SiteIndex } from './dataset.ts';
import { activeProblems, fieldsWithParents } from './lists.ts';
import { perIndex } from './per-index.ts';
import { headlineOf, leadStatements } from './status.ts';
import { inlineToText } from './text.ts';

/**
 * Groups of problems by what happened to the evidence, across all fields. A problem keeps its
 * own page, and appears here too.
 */
const GROUPS = [
  {
    slug: 'repeated',
    name: 'Results others tried to repeat',
    note: 'Somebody else ran the study, the code or the test again. The status says whether it held up',
  },
  {
    slug: 'predictions',
    name: 'Predictions put to the test',
    note: 'A computer or a theory said what should work, and a laboratory tried it',
  },
  {
    slug: 'forecasts',
    name: 'Bets on the future',
    note: 'Two people bet in public on what would happen, and a list says who won',
  },
  {
    slug: 'disproved',
    name: 'Conjectures that turned out false',
    note: 'A source lists the statement as disproved',
  },
  {
    slug: 'retracted',
    name: 'Retracted findings',
    note: 'The publisher or the authors took it back',
  },
  {
    slug: 'abandoned-theories',
    name: 'Abandoned theories',
    note: 'Ideas that scholars once held and gave up',
  },
  {
    slug: 'false-discoveries',
    name: 'Discoveries that were not there',
    note: 'Planets, elements, gene links, islands and tsunamis that were reported and later struck off',
  },
  {
    slug: 'medical-reversals',
    name: 'Medical practices that were overturned',
    note: 'In use until a trial found that they do not help, or help no more than the alternative',
  },
  {
    slug: 'old-debates',
    name: 'Old puzzles that were settled',
    note: 'Questions that divided or stumped a field until the evidence decided',
  },
  {
    slug: 'disputed',
    name: 'Disputed findings',
    note: 'Results differ, or specialists do not accept the claim',
  },
  {
    slug: 'measurements',
    name: 'Measurements that do not agree',
    note: 'Careful experiments give different numbers for the same thing',
  },
  {
    slug: 'rival-answers',
    name: 'Rival dates and places',
    note: 'Scholars put the same period in different years, or the same town in different places',
  },
  {
    slug: 'unconfirmed',
    name: 'Unconfirmed discoveries',
    note: 'Reported, and not confirmed yet',
  },
  {
    slug: 'unchecked-proofs',
    name: 'Claimed proofs without a check',
    note: 'Somebody says it is solved, and we know of no outside check',
  },
  {
    slug: 'mysteries',
    name: 'Historical mysteries',
    note: 'Events, people, objects and writing that nobody has explained yet',
  },
  {
    slug: 'benchmarks',
    name: 'Benchmarks nobody has beaten',
    note: 'Test cases that researchers share, still without a proven best answer',
  },
  {
    slug: 'priorities',
    name: 'Grand challenges and research priorities',
    note: 'What funders, agencies and expert panels say needs an answer first',
  },
] as const;
type EvidenceSlug = (typeof GROUPS)[number]['slug'];

/** What the rules below look at: the main parts of a problem. */
interface Facts {
  /** Whether a part has one of these headlines. */
  rule(...rules: readonly string[]): boolean;
  /** Whether one of these sources takes a position. */
  from(...sources: readonly string[]): boolean;
  /** Whether a source that we read uses this word of ours. */
  says(value: string): boolean;
  /** The records that the positions come from, such as `solved-physics:proton-radius-puzzle`. */
  records: ReadonlySet<string>;
  /** The lists of open questions about culture have some that no document can answer. */
  isPhilosophy: boolean;
  /** For how many places scholars have argued. */
  places: number;
}

const PLANETS = ['nasa-exoplanets', 'exoplanet-eu'];
/** Their lists differ over names, which is no finding. */
const SPECIES = ['marine-names', 'marine-species', 'bird-lists', 'mammal-diversity', 'itis'];
const PREDICTED = [
  'alab',
  'alab-review',
  'arc-melting',
  'synthesizability',
  'predicted-superconductors',
  'high-entropy-borides',
  'high-entropy-carbides',
  'high-entropy-ceramics',
  'high-entropy-oxides',
  'solid-reactions',
  'designed-binders',
];
/** Puzzles about one number that a list of open or solved questions has a page for. */
const PUZZLES = ['open-questions:neutron-lifetime-puzzle', 'open-questions:hubble-tension'];

/** Which problems belong to each group. A new source joins by its name here. */
const RULES: Readonly<Record<EvidenceSlug, (facts: Facts) => boolean>> = {
  repeated: ({ rule, from }) =>
    rule('E3', 'E4', 'E5', 'E6', 'E7', 'E10', 'C2', 'C3', 'C4', 'C5', 'C6') ||
    from('rebuilt-models'),
  predictions: ({ rule, from }) => from(...PREDICTED) && !rule('E12'),
  forecasts: ({ from }) => from('long-bets'),
  disproved: ({ rule, says }) => rule('H3', 'H4', 'H5', 'H6', 'H16') && says('disproved'),
  retracted: ({ rule }) => rule('E1', 'E16', 'C1'),
  'abandoned-theories': ({ rule, from }) =>
    rule('E23') && from('discarded-theories', 'proposed-language-families'),
  'false-discoveries': ({ rule, from }) =>
    (rule('E2', 'E23') && from(...PLANETS, 'gencc', 'chemistry-lists', 'tsunamis', 'minerals')) ||
    from('phantom-islands'),
  'medical-reversals': ({ from }) => from('medical-reversals'),
  'old-debates': ({ rule, from }) => from('settled-debates', 'solved-physics') && !rule('E12'),
  disputed: ({ rule, from }) =>
    rule('H1', 'H2', 'E13', 'E14') && !from('particle-measurements', ...SPECIES),
  measurements: ({ from, records }) =>
    from('particle-measurements') || PUZZLES.some((id) => records.has(id)),
  'rival-answers': ({ rule, places }) => rule('I1') || (rule('I6') && places > 1),
  unconfirmed: ({ rule, from }) =>
    rule('E9', 'E11', 'E12') &&
    from(...PLANETS, 'gwosc', 'ias-gravitational-waves', 'particle-data-group', 'gencc'),
  'unchecked-proofs': ({ rule }) => rule('H7', 'H8', 'H9', 'H14', 'H15'),
  mysteries: ({ rule, from, isPhilosophy }) =>
    rule('I6') &&
    !isPhilosophy &&
    from('historical-problems', 'history-lists', 'culture-lists', 'open-questions'),
  benchmarks: ({ rule, from }) =>
    rule('H13', 'H17', 'H19') &&
    from(
      'miplib',
      'minlplib',
      'scheduling-benchmarks',
      'salesman-tours',
      'psplib',
      'qaplib',
      'steinlib',
    ),
  priorities: ({ rule, from }) =>
    rule('E25', 'C10', 'H13', 'H17', 'H19') &&
    from(
      'priority-lists',
      'uk-research-questions',
      'doe-key-questions',
      'nasa-shortfalls',
      'biology-millennium',
      'clay',
    ),
};

const town = z.object({ proposals: z.array(z.unknown()) });

function factsOf(index: SiteIndex, problem: Problem): Facts {
  const parts = leadStatements(index, problem.id);
  const rules = new Set(parts.map((part) => headlineOf(index, part).headline_rule));
  const positions = parts.flatMap(({ id }) => index.positionsByStatement.get(id) ?? []);
  const sources = new Set(positions.map((p) => p.source_id));
  const versions = positions.flatMap(
    (p) => index.recordVersions.get(p.source_record_version_id ?? '') ?? [],
  );
  const proposals = versions.map(({ fields_json }) => {
    const read = town.safeParse(fields_json);
    return read.success ? read.data.proposals.length : 0;
  });
  return {
    rule: (...wanted) => wanted.some((rule) => rules.has(rule)),
    from: (...wanted) => wanted.some((source) => sources.has(source)),
    says: (value) => positions.some((p) => p.value === value),
    records: new Set(versions.map((version) => version.source_record_id)),
    isPhilosophy: [...fieldsWithParents(index, problem)].includes('arts-and-humanities'),
    places: Math.max(0, ...proposals),
  };
}

/** The problems of each group, by their places in the order "Suggested". */
const placesByGroup = perIndex((index) => {
  const places = new Map<EvidenceSlug, number[]>(GROUPS.map(({ slug }) => [slug, []]));
  for (const [i, problem] of activeProblems(index).entries()) {
    const facts = factsOf(index, problem);
    for (const [slug, list] of places) if (RULES[slug](facts)) list.push(i);
  }
  return places;
});

export function evidenceFile(index: SiteIndex): EvidenceFile {
  return Object.fromEntries(
    GROUPS.map(({ slug, name, note }) => [
      slug,
      { name, text: `${note}.`, rows: toGaps(placesByGroup(index).get(slug) ?? []) },
    ]),
  );
}

/** The parts of the page, and what is in each. */
const PARTS: readonly { title: string; note: string; groups: readonly EvidenceSlug[] }[] = [
  {
    title: 'Put to the test',
    note: 'Somebody checked. Some held up, and some did not.',
    groups: ['repeated', 'predictions', 'disproved', 'forecasts'],
  },
  {
    title: 'What we got wrong',
    note: 'Once believed or reported, and since given up.',
    groups: ['medical-reversals', 'false-discoveries', 'retracted', 'abandoned-theories'],
  },
  {
    title: 'Where evidence conflicts',
    note: 'Good sources give different answers. Some of these fights have ended.',
    groups: ['disputed', 'rival-answers', 'measurements', 'old-debates'],
  },
  {
    title: 'Waiting for proof',
    note: 'Reported or claimed, and nobody else has confirmed it.',
    groups: ['unconfirmed', 'unchecked-proofs'],
  },
  {
    title: 'Still to be found',
    note: 'Questions that people have set themselves.',
    groups: ['priorities', 'benchmarks', 'mysteries'],
  },
];

const MOST_EXAMPLES = 3;

/**
 * Problems that many readers know, by title, for the groups whose first entries say little.
 * One that leaves its group gives way to the next, so nobody has to keep this up.
 */
const KNOWN: Partial<Record<EvidenceSlug, readonly string[]>> = {
  repeated: [
    'Power Posing',
    'Feeling the future: Experimental evidence for anomalous retroactive influences on cognition and affect.',
    'BetrFS: A Compleat File System for Commodity SSDs',
  ],
  disproved: ['Jacobian conjecture', "Borsuk's conjecture", "Euler's sum of powers conjecture"],
  'medical-reversals': [
    'Does ginkgo prevent dementia?',
    'Do hip protectors prevent broken hips in older people at high risk?',
    'Does early goal-directed therapy save more people in septic shock?',
  ],
  'false-discoveries': [
    'Fomalhaut b',
    'Is Sandy Island in the Coral Sea, reported in 1774, really there?',
    'Is coronium a chemical element?',
  ],
  'abandoned-theories': ['Luminiferous aether', 'Phlogiston theory', 'Altaic language family'],
  disputed: ['Do bicycle lanes reduce crashes?', 'Aldebaran c'],
  'rival-answers': [
    'Where was Mount Sinai, named in Ex 16:1?',
    'Where was Ophir, named in 1 Kgs 9:28?',
    'Bronze Age (United Kingdom)',
  ],
  'old-debates': [
    'Did the Moon form when a body the size of Mars hit the young Earth?',
    'Did bats fly before they found their way by echo?',
    'Faster-than-light neutrino anomaly',
  ],
  mysteries: ['Amelia Earhart', 'Voynich manuscript', 'Princes in the Tower'],
};

export interface EvidenceGroup {
  slug: EvidenceSlug;
  name: string;
  note: string;
  href: string;
  total: number;
  /** The first of its problems, from different fields where it has some. */
  examples: { title: string; path: string; field: string }[];
}

function examplesOf(index: SiteIndex, slug: EvidenceSlug, problems: readonly Problem[]): Problem[] {
  const known = (KNOWN[slug] ?? []).flatMap(
    (title) => problems.find((problem) => problem.title === title) ?? [],
  );
  const scienceOf = ({ id }: Problem) =>
    index.fieldsByProblem.get(id)?.[0]?.field_id.split('/')[0] ?? '';
  const seen = new Set<string>();
  const firsts = problems.filter((problem) => {
    const science = scienceOf(problem);
    return !seen.has(science) && seen.add(science);
  });
  const inOrder = [...known, ...firsts, ...problems.slice(0, MOST_EXAMPLES)];
  return [...new Set(inOrder)].slice(0, MOST_EXAMPLES);
}

/** What /evidence shows. A group without problems is left out, and so is an empty part. */
export const evidenceParts = perIndex((index) => {
  const all = activeProblems(index);
  const groupOf = (slug: EvidenceSlug): EvidenceGroup[] => {
    const { name, note } = GROUPS.find((g) => g.slug === slug) ?? { name: '', note: '' };
    const problems = (placesByGroup(index).get(slug) ?? []).flatMap((i) => all[i] ?? []);
    if (problems.length === 0) return [];
    const examples = examplesOf(index, slug, problems).map((problem) => ({
      title: inlineToText(problem.title),
      path: problemPath(problem),
      field: must(index.fields, index.fieldsByProblem.get(problem.id)?.[0]?.field_id ?? '').name,
    }));
    const href = hrefOf({ ...EVERYTHING, evidence: slug });
    return [{ slug, name, note, href, total: problems.length, examples }];
  };
  return PARTS.map(({ title, note, groups }) => ({
    title,
    note,
    groups: groups.flatMap(groupOf),
  })).filter(({ groups }) => groups.length > 0);
});

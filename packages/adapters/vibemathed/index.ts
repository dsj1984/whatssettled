import {
  defineAdapter,
  type FactsInput,
  htmlToText,
  type ListedQuestion,
  listedFacts,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/** How far a result is settled. Only the first gets a position. */
const RESOLUTIONS = {
  resolved: true,
  candidate: false,
  partial: false,
  variant: false,
  retracted: false,
} as const;

/** Who checked a result, for the three kinds of check that somebody other than the authors made. */
const CHECKS = {
  'expert-verified': 'A named expert checked the proof',
  'lean-verified': 'A computer checked the proof in Lean, and the statement was read',
  'site-confirmed': 'The keepers of VibeMathed checked it',
  // The proof is in Lean, and nobody says that it proves the right statement.
  'lean-checked': null,
  unreviewed: null,
  contested: null,
} as const;

const RESULTS = { proved: 'proved', disproved: 'disproved', independent: 'independent' } as const;

const SUBJECTS = {
  Algebra: '16',
  'Algorithms & optimization': '90',
  Analysis: '46',
  Combinatorics: '05',
  'Differential equations': '35',
  'Geometry & topology': '51',
  'Logic & foundations': '03',
  'Mathematical physics': '81',
  'Number theory': '11',
  'Probability & statistics': '60',
  'Quantum information & computing': '81',
  'Theoretical computer science': '68',
} as const;

/** Entries about a statement that Formal Conjectures has. `curation/matches.yaml` joins them. */
const LISTED: ReadonlySet<string> = new Set([
  'crouzeix-s-conjecture',
  'generalized-riemann-hypothesis',
  'green-open-problem-57',
  'grothendieck-finite-flat-group-schemes',
  'hadamard-matrix-of-order-668',
  'jacobian-conjecture',
  'kourovka-19-25-totient-sums',
  'petersen-coloring-conjecture',
  'riemann-hypothesis',
  'schiffer-conjecture',
  'sendov-s-conjecture',
  'wow-conjecture-103',
  'wow-conjecture-109',
  'wow-conjecture-143',
  'wow-graph-conjecture-2',
]);

/** Entries that say the same as another one, or answer a part of a question we list whole. */
const LEFT_OUT: ReadonlySet<string> = new Set([
  // Erdős Problem 865 has an entry of its own.
  'erdos-sos-pairwise-sums-5-8',
  // Formal Conjectures states each of the five cases, and more.
  'ame-states-five-open-cases',
]);

const entrySchema = z.object({
  slug: z.string().regex(/^[\w-]+$/),
  name: z.string().min(1),
  problemNumber: z.number().int().nullable(),
  fieldGroup: z.string(),
  posedBy: z.string().nullable(),
  yearPosed: z.number().int().nullable(),
  solveType: z.string(),
  resolution: z.string(),
  /** Some have only a month or a year. */
  solveDate: z
    .string()
    .regex(/^\d{4}(?:-\d\d){0,2}$/)
    .nullable(),
  model: z.string().nullable(),
  humanCollaborators: z.array(z.string()).nullable(),
  verification: z.string(),
  sourceUrl: z.url({ protocol: /^https?$/ }).nullable(),
  /** The large release that it came with, such as "openai-math-2026-10". */
  collection: z.string().nullable().default(null),
});
type Entry = z.infer<typeof entrySchema>;

/** What is kept of a claim that settles nothing here: enough to count it by month and check. */
const claimSchema = z.object({
  checked: z.string(),
  claimed_on: z.string().nullable(),
  group: z.string(),
  release: z.string().nullable(),
});

const fieldsSchema = z.object({
  asked_by: z.string().nullable(),
  asked_in: z.number().nullable(),
  checked: z.string(),
  /** Its number, for a problem of Paul Erdős. */
  erdos: z.string().nullable(),
  group: z.string(),
  model: z.string().nullable(),
  people: z.array(z.string()),
  result: z.string(),
  settled_on: z.string().nullable(),
  source: z.string().nullable(),
});

const entriesIn = (body: string): Entry[] =>
  z.object({ problems: z.array(entrySchema) }).parse(JSON.parse(body)).problems;

const isSettled = ({ slug, resolution, verification }: Entry) =>
  readStatus(RESOLUTIONS, resolution) &&
  readStatus(CHECKS, verification) !== null &&
  !LEFT_OUT.has(slug);

/** Somebody says that AI helped answer the whole question, and nobody disputes it. */
const isClaimed = (entry: Entry) =>
  (readStatus(RESOLUTIONS, entry.resolution) || entry.resolution === 'candidate') &&
  entry.verification !== 'contested' &&
  !LEFT_OUT.has(entry.slug) &&
  !isSettled(entry);

/**
 * A claim has a record of its own. When it is checked or settled, or stops being so, one record
 * goes and another comes, so no position outlives its check.
 */
const claimId = ({ slug, verification }: Entry) =>
  `${slug}:${readStatus(CHECKS, verification) === null ? 'unchecked' : 'claim'}`;
const isClaimId = (id: string) => /:(?:unchecked|claim)$/.test(id);

const erdosNumber = ({ slug, problemNumber }: Entry) =>
  problemNumber?.toString() ?? /^erdos-(\d+)-/.exec(slug)?.[1] ?? null;

/** The Kourovka Notebook has its own numbers, which `kourovka` uses as the keys of its pages. */
function pageOf(slug: string): string {
  const [, chapter, number] = /^kourovka-(\d+)-(\d+)-/.exec(slug) ?? [];
  return chapter ? `kourovka:${chapter}.${number}` : `vibemathed:${slug}`;
}

/** Problems that people and AI models settled together, with who checked the answer. */
export const adapter = defineAdapter({
  manifest,
  parserVersion: '3',

  parse: (item) => [
    ...entriesIn(item.body)
      .filter(isClaimed)
      .map((entry) => ({
        native_id: claimId(entry),
        url: `https://vibemathed.com/problem/${entry.slug}`,
        title: entry.name,
        fields: {
          checked: entry.verification,
          claimed_on: entry.solveDate,
          group: entry.fieldGroup,
          release: entry.collection,
        },
      })),
    ...entriesIn(item.body)
      .filter(isSettled)
      .map((entry) => ({
        native_id: entry.slug,
        url: `https://vibemathed.com/problem/${entry.slug}`,
        title: entry.name,
        fields: {
          // Formulas do not show in the table of details.
          asked_by: entry.posedBy?.includes('$')
            ? null
            : entry.posedBy && htmlToText(entry.posedBy),
          asked_in: entry.yearPosed,
          checked: entry.verification,
          erdos: erdosNumber(entry),
          group: entry.fieldGroup,
          model: entry.model,
          people: entry.humanCollaborators ?? [],
          release: entry.collection,
          result: entry.solveType,
          settled_on: entry.solveDate,
          source: entry.sourceUrl,
        },
      })),
  ],

  emit(record): FactsInput {
    if (isClaimId(record.native_id)) {
      const { checked, group } = claimSchema.parse(record.fields);
      readStatus(CHECKS, checked);
      readStatus(SUBJECTS, group);
      return {};
    }
    const fields = fieldsSchema.parse(record.fields);
    const { erdos, people, source } = fields;
    const slug = record.native_id;
    const check = readStatus(CHECKS, fields.checked);
    const details: NonNullable<ListedQuestion['facts']>[number][] = [];
    const add = (name: string, value: string | null, url?: string) => {
      if (value) details.push({ name, value, ...(url && { url }) });
    };
    add('Asked by', fields.asked_by);
    add('Asked in', fields.asked_in?.toString() ?? null);
    add('AI that worked on it', fields.model);
    add('People who worked on it', new Intl.ListFormat('en').format(people));
    add('How it was checked', check);
    add(
      'The answer',
      source && new URL(source).hostname.replace(/^www\./, ''),
      source ?? undefined,
    );

    const { page, ...facts } = listedFacts({
      key: `vibemathed:${slug}`,
      page: pageOf(slug),
      title: record.title ?? slug,
      label: 'The question',
      question: null,
      subfield: `msc:${readStatus(SUBJECTS, fields.group)}`,
      tier: 'formal',
      // For a problem of Erdős, "proved" often repeats the "solved" of erdosproblems.com, also
      // where the answer was no.
      value:
        erdos && fields.result === 'proved'
          ? 'solved_unspecified'
          : readStatus(RESULTS, fields.result),
      word: `resolved, ${fields.result}, ${fields.checked}`,
      url: record.url,
      article: record.url,
      // A position has a day or a year, and no month.
      on: fields.settled_on?.length === 7 ? fields.settled_on.slice(0, 4) : fields.settled_on,
      facts: details,
    });
    return {
      ...facts,
      ...(erdos || LISTED.has(slug) ? {} : { page }),
      refs: erdos ? [{ scheme: 'erdos', value: erdos, relation: 'same' }] : [],
    };
  },

  shapeOf: (item) => entriesIn(item.body),
  guards: { minRecords: 900, maxChangePct: 20, maxGonePct: 10 },
});

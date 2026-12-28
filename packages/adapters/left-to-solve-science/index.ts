import {
  defineAdapter,
  type FetchContext,
  fetchGit,
  type RawItem,
  readStatus,
} from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { LISTS, manifest } from './manifest.ts';

/** At most this many references are linked from a page. */
const MOST_REFERENCES = 3;

const entrySchema = z.object({
  id: z.string().regex(/^[a-z\d-]+$/),
  title: z.string().min(1),
  status: z.string(),
  url: z.url({ protocol: /^https$/ }),
});

const listSchema = z.object({
  problems: z.array(
    z.union([
      // Physics and biology.
      entrySchema.extend({
        fields: z.array(z.string()),
        verify: z.string(),
        references: z.array(z.url({ protocol: /^https?$/ })),
        authors: z.array(z.string()).default([]),
        year: z.number().int().nullish(),
        results: z.array(z.object({ date: z.iso.date() })),
      }),
      // Computer science and chemistry, which name one subject and give no references.
      entrySchema.extend({ field: z.string().min(1), check: z.string() }).transform((entry) => ({
        ...entry,
        fields: [entry.field],
        verify: entry.check,
        references: [],
        authors: [],
        year: null,
        results: [],
      })),
    ]),
  ),
});

/**
 * The neurology list has no address of its own for programs. The main list names it as the
 * collection of an entry, and says the status in other words. All of them ask for a proof.
 */
const collectionSchema = z
  .object({
    total: z.number(),
    items: z.array(
      z.object({
        id: entrySchema.shape.id,
        title: entrySchema.shape.title,
        source: z.literal('Neurology (Lean)'),
        kind: z.enum(['open', 'known']),
        fields: z.array(z.string()),
        pending: z.boolean(),
        solved: z.boolean(),
      }),
    ),
  })
  .refine(({ total, items }) => total === items.length, 'The list goes on after this page')
  .transform(
    ({ items }): z.infer<typeof listSchema> => ({
      problems: items.map(({ id, title, kind, fields, pending, solved }) => ({
        id,
        title,
        status: solved || kind === 'known' ? 'settled' : pending ? 'checking' : 'open',
        url: `https://lefttosolve.com/neurology/p/${id}`,
        fields,
        verify: 'lean',
        references: [],
        authors: [],
        year: null,
        results: [],
      })),
    }),
  );

function problemsOf(body: string) {
  const list: unknown = JSON.parse(body);
  const isCollection = z.object({ items: z.array(z.unknown()) }).safeParse(list).success;
  return (isCollection ? collectionSchema : listSchema).parse(list).problems;
}

const fieldsSchema = z.object({
  authors: z.array(z.string()),
  check: z.string(),
  /** Entries stored before 2026-12-29 have none until the next run reads them again. */
  lean: z.string().nullable().default(null),
  references: z.array(z.string()),
  results: z.object({ count: z.number(), latest: z.string().nullable() }),
  status: z.string(),
  subjects: z.array(z.string()),
  year: z.number().nullable(),
});

/**
 * From the menu "Open or settled" on https://lefttosolve.com/physics, each with the words that
 * the site shows. A computed bound never settles a problem there, however many are sent.
 */
const STATUS = {
  open: { value: 'open', word: 'Open' },
  /** Lean accepted a proof, and nobody has compared its statement with the problem yet. */
  checking: { value: 'claimed', word: 'Proof accepted · statement being verified' },
  settled: { value: 'solved_unspecified', word: 'Settled' },
  /** A review found a fault in the statement, which says nothing about the question. */
  flagged: null,
} as const;

/** From https://lefttosolve.com/physics/verify. */
const CHECKS = {
  lean: 'A proof that the program Lean accepts',
  certified: 'A computation that proves a bound. It narrows the answer, and does not settle it',
  file: 'An example that a program can check',
} as const;

/** The part of our own that holds each list. */
const PARTS: Readonly<Record<string, string>> = {
  physics: 'own:mathematical-physics',
  biology: 'own:mathematical-biology',
  cs: 'own:theory',
  chemistry: 'own:mathematical-chemistry',
  neurology: 'own:mathematical-neuroscience',
};

/** What a subject belongs to in mathematics too. One that is not here adds nothing. */
const CLASSES: Readonly<Record<string, string>> = {
  'Classical Mechanics': 'msc:70',
  'Condensed Matter': 'msc:82',
  'Fluid Dynamics': 'msc:76',
  'Nonlinear Dynamics & Chaos': 'msc:37',
  'Quantum Information': 'msc:81P',
  'Quantum Mechanics': 'msc:81',
  'Statistical Mechanics': 'msc:82',
  'Automata, languages & words': 'msc:68',
  'Codes, information & cryptography': 'msc:94',
  Complexity: 'msc:68',
  'Computability & small machines': 'msc:03',
  'Computational geometry': 'msc:52',
  'Graphs & combinatorics': 'msc:05',
  'Logic, proofs & verification': 'msc:03',
  'Quantum computing': 'msc:81P',
  'Chemical graph theory': 'msc:05',
  'Density functional theory': 'msc:81',
  'Packings of atoms & particles': 'msc:52',
  'Quantum chemistry': 'msc:81',
  Combinatorics: 'msc:05',
  'Dynamical Systems': 'msc:37',
};

/**
 * Entries that ask what a page of another source asks. Claude read each pair side by side on
 * 2026-12-28. One that is missing here has a page of its own, which does no harm. Those that
 * Formal Conjectures states are in curation/matches.yaml, and so is a second one for a page.
 */
const SAME_AS: Readonly<Record<string, readonly string[]>> = {
  'lieb-oxford-inequality-optimal-constant': ['open-quantum:M19'],
  // That entry may itself be on the page of the QIQCOP Zoo, here and below.
  'maximum-seven-qubit-distance-two-code': ['open-quantum:A49', 'qiqcop:op_5ea7cb9abb281829'],
  'one-rule-srs-nonlooping': ['rtaloop:95'],
  'one-rule-srs-termination-decidable': ['computing-question:arXiv-2608-19397-a'],
  'rta58-strongly-nonoverlapping-right-linear-confluence': ['rtaloop:58'],
  's-combinator-word-problem': ['rtaloop:97'],
  'one-relation-monoid-word-problem': ['computing-question:arXiv-2608-19397-d'],
  'e-emst-3d': ['topp:5'],
  'e-topp16-polygonizations': ['topp:16'],
  'e-topp22-minlink': ['topp:22'],
  'e-flip-3d': ['topp:28'],
  'e-topp29-ham-tetra': ['topp:29'],
  'e-topp38-compatible-tri': ['topp:38'],
  'e-topp46-3d-orth-2bend': ['topp:46'],
  'e-topp54-solid-grid-tsp': ['topp:54'],
  'e-topp64-polycube-unfold': ['topp:64'],
  'e-topp77-zipper': ['topp:77'],
  'tcs500-0036-bpp-versus-bqp': ['open-quantum:A1'],
  'tcs500-0037-np-outside-bqp': ['open-quantum:A2'],
  'tcs500-6448-qma-versus-qcma': ['open-quantum:A3'],
  'tcs500-2229-qma-versus-qma2': ['open-quantum:A5', 'qiqcop:op_61cc0e261b3889c6'],
  'tcs500-6522-graph-isomorphism-in-bqp': ['open-quantum:A14', 'qiqcop:op_7249a79e1534f6ab'],
  'tcs500-6580-information-theoretic-classical-verifica': [
    'open-quantum:A19',
    'qiqcop:op_3770ad932d54692f',
  ],
  'tcs500-6521-dihedral-hidden-subgroup-problem-in-bqp': [
    'open-quantum:A21',
    'qiqcop:op_90a05e57e44c086e',
  ],
  'tcs500-6449-quantum-versus-classical-nonuniform-advi': ['qiqcop:op_be6ef344bdef0646'],
  'l-vs-nl': ['question:l-versus-nl'],
  'ph-vs-pspace': ['question:ph-versus-pspace'],
  'pit-derandomization': ['question:polynomial-identity-testing'],
  'b2-tcs-7179': ['question:edit-distance'],
  'e-dfs-nc': ['question:depth-first-search-in-nc'],
  'yang-maximal-eigenvalue-k-electron-density-matrix': ['open-quantum:B26'],
};

/** The biology list asks for this constant too. Its entry adds to the page of the physics one. */
const REPEATS: Readonly<Record<string, string>> = {
  'klarner-constant-lattice-animals': 'klarner-constant-polyomino-growth',
};

/** Its own title reads as if it were about the Smith conjecture on knots. */
const TITLES: Readonly<Record<string, string>> = {
  'nicholson-blowflies-smith-conjecture':
    'Nicholson’s blowflies equation: does local stability imply global attractivity?',
};

const DAY = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

function resultsText({ count, latest }: z.infer<typeof fieldsSchema>['results']): string | null {
  if (count === 0 || latest === null) return null;
  const last = DAY.format(new Date(`${latest}T00:00:00Z`));
  return count === 1 ? `1, on ${last}` : `${count}, the latest on ${last}`;
}

/** "n^{1/4}" as "n^(1/4)". Outside of dollar signs, nothing later reads it as TeX. */
const plainPowers = (title: string) =>
  title.includes('$') ? title : title.replace(/([\^_])\{([^{}]*)\}/g, '$1($2)');

function subfieldsOf(list: string, subjects: readonly string[]): string[] {
  const part = PARTS[list];
  if (!part) throw new Error(`"${list}" is no list that we know`);
  if (list === 'biology') return [part, 'msc:92'];
  const classes = subjects.flatMap((subject) => CLASSES[subject] ?? []);
  return [part, ...(list === 'neurology' ? ['msc:92'] : []), ...new Set(classes)];
}

/** One link for each paper, though a problem often names several places in it. */
function referencesOf(urls: readonly string[]): { name: string; value: string; url: string }[] {
  const seen = new Map<string, string>();
  for (const url of urls) {
    const { hostname, pathname } = new URL(url);
    const paper = /(\d{4}\.\d{4,5})/.exec(hostname === 'arxiv.org' ? pathname : '')?.[1];
    const doi = hostname === 'doi.org' ? pathname.slice(1) : null;
    const value = paper ? `arXiv ${paper}` : doi || hostname.replace(/^www\./, '');
    if (!seen.has(value)) seen.set(value, paper ? `https://arxiv.org/abs/${paper}` : url);
  }
  return [...seen]
    .slice(0, MOST_REFERENCES)
    .map(([value, url]) => ({ name: 'Reference', value, url }));
}

const REPOSITORY = 'https://github.com/lefttosolve2/open-math-agents';
const FOLDER = 'statements/';

/** The lists, each with the statements in Lean by problem. The repository has 59,000 others. */
async function* fetchLists({ http }: FetchContext): AsyncIterable<RawItem> {
  const lists: Omit<RawItem, 'context'>[] = [];
  for (const [name, url] of Object.entries(LISTS)) {
    lists.push({ name, url, body: (await http.get(url)).body });
  }
  const wanted = lists
    .flatMap(({ body }) => problemsOf(body))
    .map(({ id }) => `/${FOLDER}${id}.lean`);
  const context: Record<string, string> = {};
  for await (const { name, body } of fetchGit({ url: REPOSITORY, include: wanted, context: [] })) {
    context[name.slice(FOLDER.length, -'.lean'.length)] = body.trim();
  }
  // Without this, a change of the folder would take every statement off its page.
  if (Object.keys(context).length === 0) throw new Error(`${REPOSITORY} has no statements`);
  for (const list of lists) yield { ...list, context };
}

export const adapter = defineAdapter({
  manifest,
  parserVersion: '4',

  probe: async () => null,
  fetch: fetchLists,

  parse(item) {
    return problemsOf(item.body).map((entry) => ({
      native_id: entry.id,
      url: entry.url,
      title: entry.title,
      fields: {
        authors: entry.authors,
        check: entry.verify,
        lean: item.context[entry.id] ?? null,
        references: entry.references,
        results: {
          count: entry.results.length,
          latest:
            entry.results
              .map(({ date }) => date)
              .sort()
              .at(-1) ?? null,
        },
        status: entry.status,
        subjects: entry.fields,
        year: entry.year ?? null,
      },
    }));
  },

  emit(record) {
    const fields = fieldsSchema.parse(record.fields);
    const status = readStatus(STATUS, fields.status);
    const check = readStatus(CHECKS, fields.check);
    const id = record.native_id;
    const list = new URL(record.url).pathname.split('/')[1] ?? '';
    const twins = SAME_AS[id];
    const results = resultsText(fields.results);
    const posed = [fields.authors.join(', '), fields.year].filter(Boolean).join(', ');
    return {
      page: {
        key: `left-to-solve:${REPEATS[id] ?? id}`,
        title: TITLES[id] ?? plainPowers(record.title ?? id),
        label: 'The question',
        subfields: subfieldsOf(list, fields.subjects),
        ...(REPEATS[id] ? { opens: false } : {}),
        ...(twins ? { opens: 'alone' as const, also: [...twins] } : {}),
      },
      statements: [
        {
          key: id,
          role: 'main',
          label: 'The question',
          kind: 'natural',
          language: 'en',
          // No license lets us copy the wording.
          body: null,
          identity_text: `left-to-solve:${id}`,
          lean_name: null,
          context_json: {
            facts: [
              ...(fields.subjects.length > 0
                ? [{ name: 'Subject', value: fields.subjects.join(', ') }]
                : []),
              ...(posed ? [{ name: 'Posed by', value: posed }] : []),
              { name: 'What counts as an answer', value: check },
              ...(results ? [{ name: 'Results checked there', value: results }] : []),
              ...referencesOf(fields.references),
            ],
            ...(fields.lean && {
              in_lean: {
                text: fields.lean,
                url: `${REPOSITORY}/blob/main/${FOLDER}${id}.lean`,
                license_spdx: 'Apache-2.0',
              },
            }),
          },
          license_spdx: null,
        },
      ],
      positions: status
        ? [
            {
              statement_key: id,
              tier: 'formal',
              value: status.value,
              original_word: status.word,
              source_url: record.url,
              // The site gives no date for a status.
              asserted_at: null,
            },
          ]
        : [],
    };
  },

  shapeOf(item) {
    const list = z.record(z.string(), z.unknown()).parse(JSON.parse(item.body));
    return z.array(z.unknown()).parse(list.problems ?? list.items);
  },
  guards: { minRecords: 500, maxChangePct: 20, maxGonePct: 10 },
});

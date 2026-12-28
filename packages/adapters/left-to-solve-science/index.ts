import { defineAdapter, readStatus } from '@whatssettled/adapter-kit';
import { z } from 'zod';
import { manifest } from './manifest.ts';

/** At most this many references are linked from a page. */
const MOST_REFERENCES = 3;

const listSchema = z.object({
  problems: z.array(
    z.object({
      id: z.string().regex(/^[a-z\d-]+$/),
      title: z.string().min(1),
      status: z.string(),
      fields: z.array(z.string()),
      verify: z.string(),
      references: z.array(z.url({ protocol: /^https?$/ })),
      authors: z.array(z.string()).default([]),
      year: z.number().int().nullish(),
      results: z.array(z.object({ date: z.iso.date() })),
      url: z.url({ protocol: /^https$/ }),
    }),
  ),
});

const fieldsSchema = z.object({
  authors: z.array(z.string()),
  check: z.string(),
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
} as const;

/** What its physics belongs to in mathematics too. A subject that is not here adds nothing. */
const CLASSES: Readonly<Record<string, string>> = {
  'Classical Mechanics': 'msc:70',
  'Condensed Matter': 'msc:82',
  'Fluid Dynamics': 'msc:76',
  'Nonlinear Dynamics & Chaos': 'msc:37',
  'Quantum Information': 'msc:81P',
  'Quantum Mechanics': 'msc:81',
  'Statistical Mechanics': 'msc:82',
};

/**
 * Entries that ask what a page of another source asks. Claude read each pair side by side on
 * 2026-12-28. One that is missing here has a page of its own, which does no harm. The refined
 * BMV conjecture is in curation/matches.yaml, because Formal Conjectures states it.
 */
const SAME_AS: Readonly<Record<string, readonly string[]>> = {
  'lieb-oxford-inequality-optimal-constant': ['open-quantum:M19'],
  // That entry may itself be on the page of the QIQCOP Zoo.
  'maximum-seven-qubit-distance-two-code': ['open-quantum:A49', 'qiqcop:op_5ea7cb9abb281829'],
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

function subfieldsOf(list: string, subjects: readonly string[]): string[] {
  if (list === 'biology') return ['own:mathematical-biology', 'msc:92'];
  const classes = subjects.flatMap((subject) => CLASSES[subject] ?? []);
  return ['own:mathematical-physics', ...new Set(classes)];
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

export const adapter = defineAdapter({
  manifest,
  parserVersion: '1',

  parse(item) {
    return listSchema.parse(JSON.parse(item.body)).problems.map((entry) => ({
      native_id: entry.id,
      url: entry.url,
      title: entry.title,
      fields: {
        authors: entry.authors,
        check: entry.verify,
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
        title: TITLES[id] ?? record.title ?? id,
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

  shapeOf: (item) =>
    z.object({ problems: z.array(z.unknown()) }).parse(JSON.parse(item.body)).problems,
  guards: { minRecords: 100, maxChangePct: 20, maxGonePct: 10 },
});

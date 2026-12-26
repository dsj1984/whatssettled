import type { JsonObject } from '@whatssettled/core';

/**
 * What a source says that a problem has in common with others, such as the star of a
 * planet. Two problems with the same key are related, and `why` says how in words.
 *
 * Every source may be missing here, and so may every field: a page then still finds
 * related problems by their wording and by the list they are on. So a new source needs
 * no entry, and a source that changes its fields cannot stop a build.
 */
export interface Connection {
  key: string;
  why: string;
  /** From 0 to 1: how much two problems have in common when they share it. */
  strength: number;
  /** Where the problem stands among those that share it, such as a year. */
  at?: number | undefined;
}

/** How a source files the problem, in its own word. */
const filed = (kind: string, value: unknown, strength: number) =>
  shared(kind, value, strength, (name) => `Also filed under “${name.replaceAll('-', ' ')}”`);

/** For a short list of one kind of thing, where its name says all that there is to say. */
const sameList =
  (why: string): Read =>
  () => [{ key: `list:${why}`, why, strength: 0.3 }];

type Read = (fields: JsonObject, title: string) => (Connection | null)[];

const textOf = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null;
const textsOf = (value: unknown): string[] =>
  Array.isArray(value) ? value.flatMap((item) => textOf(item) ?? []) : [];

/** Null when the source leaves the field empty. */
function shared(
  kind: string,
  value: unknown,
  strength: number,
  why: (value: string) => string,
  at?: number,
): Connection | null {
  const text = textOf(value);
  if (text === null) return null;
  return { key: `${kind}:${text.toLowerCase()}`, why: why(text), strength, at };
}

function yearOf(value: unknown): number | undefined {
  const year = Number.parseInt(String(value ?? ''), 10);
  return Number.isNaN(year) ? undefined : year;
}

/** "1400 BC to 1300 BC" and "AD 1861 to AD 1865" start in -1400 and 1861. */
function startOfSpan(span: unknown): number | undefined {
  const [, before, year, after] = /(AD )?([\d,]+)( BC)?/.exec(textOf(span) ?? '') ?? [];
  if (!year) return undefined;
  const number = Number(year.replaceAll(',', ''));
  return after && !before ? -number : number;
}

const planet: Read = ({ star, discovery, facility, method, year }) => {
  const paper = (discovery ?? {}) as JsonObject;
  const place = textOf(facility);
  const how = place ? `with ${place}` : `by ${textOf(method)?.toLowerCase()}`;
  return [
    // One catalog writes "TOI-1749 A" where the other has "TOI-1749".
    shared('star', textOf(star)?.replace(/ A$/, ''), 1, (name) => `Around the same star, ${name}`),
    shared('paper', paper.url, 0.5, () => `First reported in the same paper, ${paper.name}`),
    place || method
      ? shared('found', textOf(year) && `${year} ${how}`, 0.3, (name) => `Also found in ${name}`)
      : null,
  ];
};

/** GW190521_074359 and 190521_074359 are both a day and a time. */
const wave: Read = (_, title) => {
  const day = /(\d{6})(?:_(\d{6}))?/.exec(title);
  const at = day ? Number(`${day[1]}${day[2] ?? '000000'}`) : undefined;
  return [{ key: 'wave', why: 'Detected around the same time', strength: 0.5, at }];
};

/** Those that nobody explained have that in common, and the others what they are. */
const gammaRays: Read = ({ kind, sigma }) => {
  const at = typeof sigma === 'number' ? sigma : undefined;
  return textOf(kind) === null
    ? [
        {
          key: 'gamma:none',
          why: 'Also a gamma-ray source without a known origin',
          strength: 0.5,
          at,
        },
      ]
    : [
        shared(
          'gamma',
          textOf(kind)?.toLowerCase(),
          0.3,
          () => 'A gamma-ray source of the same kind',
          at,
        ),
      ];
};

/** Named after the year they were found in, such as "2024 YR4". */
const asteroid: Read = ({ removed }, title) => [
  {
    key: textOf(removed) === null ? 'asteroid:open' : 'asteroid:cleared',
    why: textOf(removed) === null ? 'Also not ruled out yet' : 'Another asteroid that was cleared',
    strength: 0.3,
    at: yearOf(/\b(?:19|20)\d\d\b/.exec(title)?.[0]),
  },
];

const period: Read = ({ places, span }) =>
  textsOf(places).map((place) =>
    shared('place', place, 0.8, (name) => `Also about ${name}`, startOfSpan(span)),
  );

const prize =
  (subject: string): Read =>
  ({ laureates, year }) => [
    ...textsOf(laureates).map((name) =>
      shared('laureate', name, 1, () => `Also a Nobel Prize for ${name}`),
    ),
    {
      key: `nobel:${subject}`,
      why: `Nobel Prizes in ${subject} of nearby years`,
      strength: 0.3,
      at: yearOf(year),
    },
  ];

/** The word that the other list of schemes uses. */
const KINDS: Readonly<Record<string, string>> = {
  kem: 'key encapsulation scheme',
  sign: 'signature scheme',
  hash: 'hash function',
  kex: 'key exchange scheme',
};
const scheme: Read = ({ family, category, primitive }) => [
  shared('family', category ?? family, 0.6, (name) => `Built on the same idea: ${name}`),
  shared('primitive', KINDS[String(primitive)] ?? primitive, 0.3, (name) => `Also a ${name}`),
];

/** In nearly every compound, so they connect nothing. */
const COMMON_ELEMENTS = new Set(['C', 'H', 'N', 'O', 'P', 'S', 'F', 'Cl', 'Br', 'I']);
const compound: Read = ({ elements, formula, metals }) => {
  const listed = textsOf(elements);
  const found =
    listed.length > 0 ? listed : ((textOf(formula) ?? textOf(metals))?.match(/[A-Z][a-z]?/g) ?? []);
  return [...new Set(found)]
    .filter((element) => !COMMON_ELEMENTS.has(element))
    .map((element) => shared('element', element, 0.5, () => `Also contains ${element}`));
};

const testScore: Read = ({ organization }) => [
  shared('maker', organization, 0.8, (name) => `Another model by ${name}`),
];

const READERS: Readonly<Record<string, Read>> = {
  'nasa-exoplanets': planet,
  'exoplanet-eu': planet,
  gwosc: wave,
  'ias-gravitational-waves': wave,
  'fermi-lat': gammaRays,
  'nasa-sentry': asteroid,
  'particle-data-group': ({ group }) => [
    shared('particles', group, 0.7, (name) => `In the same group: ${name}`),
  ],
  gencc: ({ gene, gene_id, disease, disease_id, kinds }) => [
    shared('gene', gene_id, 1, () => `About the same gene, ${gene}`),
    shared('disease', disease_id, 1, () => `About the same disease, ${disease}`),
    ...textsOf(kinds)
      .slice(0, 2)
      .map((kind) => shared('kind', kind, 0.6, () => `Also about ${kind}`)),
  ],
  // GenCC, Orphanet and Mondo give the same disease the same number.
  medlineplus: ({ in_text, mondo, mondo_name }) => [
    shared('disease', mondo, 1, () => `About the same disease, ${in_text}`),
    shared('kind', mondo_name, 0.6, (name) => `Also about ${name}`),
  ],
  orphanet: ({ in_text, mondo, kinds }) => [
    shared('disease', mondo, 1, () => `About the same disease, ${in_text}`),
    ...textsOf(kinds)
      .slice(0, 2)
      .map((kind) => shared('kind', kind, 0.6, () => `Also about ${kind}`)),
  ],
  'mammal-diversity': ({ name, family }) => [
    shared('genus', textOf(name)?.split(' ')[0], 1, (genus) => `In the same genus, ${genus}`),
    shared('animals', family, 0.4, (value) => `In the same family, ${value}`),
  ],
  'fda-early-approvals': ({ drug }) => [
    shared('drug', drug, 1, () => 'Another early approval of the same drug'),
  ],
  periodo: period,
  chronontology: period,
  'nobel-physics': prize('physics'),
  'nobel-chemistry': prize('chemistry'),
  'nobel-medicine': prize('medicine'),
  'pqc-zoo': scheme,
  'ngcc-dev': scheme,
  'crypto-status': ({ use }) => [shared('use', use, 0.5, (name) => `Also used for ${name}`)],
  cod: compound,
  alab: compound,
  'arc-melting': compound,
  synthesizability: compound,
  'high-entropy-borides': compound,
  'high-entropy-carbides': compound,
  'high-entropy-ceramics': compound,
  'high-entropy-oxides': compound,
  'predicted-superconductors': compound,
  epoch: testScore,
  'hugging-face': testScore,
  'llm-stats': testScore,
  nca5: ({ message, chapter }) => [
    shared('message', message, 1, () => 'Part of the same key message'),
    shared('chapter', chapter && String(chapter), 0.6, () => 'From the same chapter'),
  ],
  'ipcc-embers': ({ theme }) => [
    shared('climate', theme, 0.6, () => 'In the same group of climate risks'),
  ],
  'erdos-db': ({ tags, oeis }) => [
    ...textsOf(tags).map((tag) => filed('tag', tag, 0.6)),
    ...textsOf(oeis).map((id) =>
      shared('oeis', id, 0.9, () => `About the same number sequence, ${id}`),
    ),
  ],
  'formal-conjectures': ({ file, collection }) => [
    shared('file', file, 1, () => 'Written up together in Formal Conjectures'),
    collection === 'GreensOpenProblems'
      ? shared('list', collection, 0.4, () => 'Also one of Green’s open problems')
      : null,
  ],
  kourovka: ({ posed_by, posed_in }) => [
    shared('poser', posed_by, 0.8, (name) => `Also posed by ${name}`, yearOf(posed_in)),
  ],
  'open-quantum': ({ area }) => [filed('quantum', area, 0.4)],
  qiqcop: ({ fields }) => textsOf(fields).map((name) => filed('quantum', name, 0.3)),
  'solved-conjectures': ({ field }) => [
    shared('topic', field, 0.6, (name) => `Also about ${name}`),
  ],
  'solved-games': sameList('Also a solved game'),
  'deciphered-scripts': sameList('Also a script that was deciphered'),
  'discarded-theories': ({ section }) => [
    shared('discarded', section, 0.6, (name) => `Also a discarded theory: ${name}`),
  ],
};

/**
 * Sources whose titles are only names. Two planets named Gliese have nothing in common,
 * and neither do a white-eared opossum and a white-eared titi.
 */
export const NAMES_ONLY: ReadonlySet<string> = new Set([
  'nasa-exoplanets',
  'exoplanet-eu',
  'gwosc',
  'ias-gravitational-waves',
  'particle-data-group',
  'mammal-diversity',
  'itis',
  'alab',
  'alab-review',
  'arc-melting',
  'synthesizability',
  'high-entropy-borides',
  'high-entropy-carbides',
  'high-entropy-ceramics',
  'high-entropy-oxides',
  'predicted-superconductors',
  'ngcc-dev',
  'pqc-zoo',
  'fermi-lat',
  'nasa-sentry',
]);

export function connectionsOf(source: string, fields: JsonObject, title: string): Connection[] {
  return (READERS[source]?.(fields, title) ?? []).filter((found) => found !== null);
}

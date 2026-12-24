import type { FactsInput } from './facts.ts';

/**
 * Names of planets. Catalogs write the same one as "HAT-P-1 b", "HAT-P-1 Ab" and
 * "HAT-P-1 A b", and call one star "Gliese 581" or "GJ 581". Nothing here guesses that
 * two different names belong together: the catalogs' own lists of other names say so.
 */

/** Three letters for a letter of the Greek alphabet, which is how NASA writes them. */
const GREEK: Readonly<Record<string, string>> = {
  alpha: 'alf',
  beta: 'bet',
  gamma: 'gam',
  delta: 'del',
  epsilon: 'eps',
  omicron: 'omi',
  upsilon: 'ups',
  iota: 'iot',
  kappa: 'kap',
  sigma: 'sig',
  theta: 'tet',
  zeta: 'zet',
  omega: 'ome',
  ksi: 'xi',
};

interface PlanetName {
  /** The name as we compare it, with the star or stars of a pair that the planet goes around. */
  readonly key: string;
  /** The name without that, for the main star or for both. Many catalogs leave it out. */
  readonly loose: string | null;
}

function starName(written: string): string {
  return written
    .toLowerCase()
    .replace(/['’]s star$/, '')
    .replace(/^(?:gliese|gl) ?(?=\d)/, 'gj ')
    .replace(/^[a-z]+(?= )/, (word) => (Object.hasOwn(GREEK, word) ? (GREEK[word] ?? '') : word))
    .replace(/[^\p{L}\p{N}.+-]/gu, '');
}

/**
 * Reads a name such as `WASP-94 A b`. Planets have a small letter and stars a capital,
 * so `K2-38 B` is a star and no planet. `(AB)` says that a planet goes around both stars.
 */
export function planetName(written: string): PlanetName {
  const name = written.replace(/\s+/g, ' ').trim();
  const both = /^(.+?) ?(?:\(AB\) ?|AB )([b-z])$/.exec(name);
  const parts = both ?? /^(.+?) ?(?:(?<=[\d ])([A-D]) ?)?(?<=[ A-D])([b-z])$/.exec(name);
  if (parts) {
    const [companion, letter] = both ? ['ab', both[2]] : [parts[2]?.toLowerCase(), parts[3]];
    const star = starName(parts[1] ?? '');
    const loose = `${star} ${letter}`;
    if (!companion) return { key: loose, loose: null };
    return {
      key: `${star}/${companion} ${letter}`,
      loose: companion.startsWith('a') ? loose : null,
    };
  }
  const second = /^(.+?) ?([A-D])$/.exec(name);
  if (second?.[1] && second[2]) {
    return { key: `${starName(second[1])}/${second[2].toLowerCase()}`, loose: null };
  }
  return { key: starName(name), loose: null };
}

/** Every key a planet goes by: the main one first, then the weaker ones, each once. */
export function planetKeys(names: readonly string[]): string[] {
  const read = names.map(planetName);
  return [
    ...new Set([...read.map((name) => name.key), ...read.flatMap((name) => name.loose ?? [])]),
  ];
}

/** The last part of a planet's name, such as `b` or `.01`, or null when it has none. */
export function planetSuffix(written: string): string | null {
  return /(?:(?<=[ \dA-D)])[b-z]|\.\d\d)$/.exec(written.trim())?.[0] ?? null;
}

/** OpenAlex: Astronomy and Astrophysics. */
const SUBFIELD = '3103';

/** Null for what the catalog does not say. The address is where a reader can check it. */
export type PlanetDetail = readonly [name: string, value: string | number | null, url?: string];

interface PlanetRecord {
  readonly title: string;
  readonly names: readonly string[];
  /** From `planetKeys`, the main one first. */
  readonly keys: readonly string[];
  readonly star: string | null;
  readonly period_days: number | null;
  /** Whether it gets a page when no other catalog has one for it. */
  readonly opens: boolean | 'alone';
  readonly facts: readonly PlanetDetail[];
  readonly position: { value: string; word: string; url: string };
}

/** Four figures are enough to know an orbit by, and the catalogs give up to twelve. */
const rounded = (value: number) => String(Number(value.toPrecision(4)));

/** The page of a planet, which asks one thing: is it there? Every catalog says it alike. */
export function planetPage(planet: PlanetRecord) {
  const { title, star, period_days, position } = planet;
  const [key = '', ...also] = planet.keys.map((name) => `exoplanet:${name}`);
  const body = `${title} is a real planet${star ? `, in orbit around the star ${star}` : ' of another star'}.`;
  const details: PlanetDetail[] = [
    ...planet.facts,
    ['Length of its year', period_days === null ? null : `${rounded(period_days)} days`],
  ];
  const facts = details.flatMap(([name, value, url]) => {
    if (value === null) return [];
    const fact = { name, value: String(value) };
    return [url ? { ...fact, url } : fact];
  });
  return {
    page: {
      key,
      also,
      agrees: (period_days === null ? {} : { period_days }) as Record<string, number>,
      title,
      names: [...planet.names],
      label: 'The planet',
      subfields: [SUBFIELD],
      opens: planet.opens,
    },
    statements: [
      {
        key: 'planet',
        role: 'main',
        label: 'The planet',
        kind: 'natural',
        language: 'en',
        body,
        identity_text: body,
        lean_name: null,
        context_json: { facts, our_words: true },
        license_spdx: null,
      },
    ],
    positions: [
      {
        statement_key: 'planet',
        tier: 'empirical',
        value: position.value,
        original_word: position.word,
        source_url: position.url,
        asserted_at: null,
      },
    ],
  } satisfies FactsInput;
}

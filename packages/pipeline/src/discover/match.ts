import { normalizeAlias, type Row } from '@whatssettled/core';

export interface ProblemMatch {
  readonly problemId: string;
  readonly rule: 'number' | 'name';
}

const KIND = 'conjectures?|hypothes[ie]s|problems?|questions?';

/** Words that, alone before "problem" or "conjecture", name nothing. */
const GENERIC = new Set(
  `a additional an and basic certain class classical covering density equation few first five four
  fundamental further gap general generalized main many mean more new number of old one open other our related
  second selection seven several similar six some strong ten that the these this three twenty two
  various weak`.split(/\s+/),
);

/** A name shared by more problems than this says too little about which is meant. */
const MAX_PER_NAME = 3;

/**
 * The names in a title that a paper could use, such as "Tuza's conjecture" in
 * "Tuza's conjecture on triangle packings". Most titles describe and have none.
 */
export function namesIn(title: string): string[] {
  const words = normalizeAlias(title)
    .replace(/\b(\w+) s\b/g, '$1')
    .split(' ');
  const end = words.findIndex((word) => new RegExp(`^(?:${KIND})$`).test(word));
  // "Conjecture 11.17(b)" and "Erdős Problem 12" are numbers in a list and not names.
  if (end < 1 || /^(?:\d+\w?|[ivx]+)$/.test(words[end + 1] ?? '')) return [];
  let name = words.slice(0, end);
  while (name[0] !== undefined && ['the', 'a', 'an', 'on'].includes(name[0])) name = name.slice(1);
  if (name.length === 0 || name.length > 5) return [];
  if (name.every((word) => GENERIC.has(word))) return [];
  // The plural and the singular are one name.
  return [
    `${name.join(' ')} ${(words[end] ?? '').replace(/s$/, '').replace(/hypothesi$|hypothese$/, 'hypothesis')}`,
  ];
}

/**
 * Stands for a dash. The Bermond–Thomassen conjecture is not Thomassen's, and the
 * quasi-Riemann hypothesis is not Riemann's.
 */
const DASH = 'xdashx';

/** TeX writes accents as commands, and `#` and spaces with a backslash or a tilde. */
function plain(text: string): string {
  return text
    .replace(/\\["'`^~=.uvHcbdkr](?:\{\\?([A-Za-z])\}|\\?([A-Za-z]))/g, '$1$2')
    .replace(/\\#/g, '#')
    .replace(/~|\\ /g, ' ')
    .replace(/[{}$]/g, '')
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '');
}

const NUMBERED =
  /\berdos(?:['’]s?)?\s+(?:open\s+)?(problems?)\s*[([]?\s*(?:no\.?|nos\.?|numbers?)?\s*#?\s*(\d{1,4})(?![\d.]*\d)((?:\s*(?:,|and|&|,\s*and)\s*#?\s*\d{1,4}\b)*)|\berdosproblems\.com\/(\d{1,4})\b/gi;

/** The Erdős numbers that a text gives. */
export function erdosNumbersIn(text: string): number[] {
  const numbers = new Set<number>();
  for (const [, word = '', first, more = '', linked] of plain(text).matchAll(NUMBERED)) {
    numbers.add(Number(first ?? linked));
    // After "problem 12, 9 pages" the nine is something else.
    if (!/s$/i.test(word) && !more.includes('#')) continue;
    for (const [number] of more.matchAll(/\d+/g)) numbers.add(Number(number));
  }
  return [...numbers];
}

const RESULT =
  /\b(?:prov(?:e|es|ed|en|ing)|proofs?|disprov\w*|settl\w*|resol(?:ve|ves|ved|ving|ution)|confirm\w*|counterexamples?|counter examples?|refut\w*|solv(?:e|es|ed|ing)|solutions?|answers?|answered|verif\w*|establish\w*|show(?:s|n)?|false|true|fails?|holds?)\b/;
const ASSUMED =
  /\b(?:assum\w*|conditional\w*|under (?:the )?(?:\w+ ){0,3}(?:hypothesis|conjecture)|motivated by|based on|analogu?e?s? of|inspired by|implies|consequences? of)\b/;

/** The columns that names are read from. */
interface NamedRows {
  readonly problems: readonly Pick<Row<'problems'>, 'id' | 'title' | 'lifecycle'>[];
  readonly aliases: readonly Row<'aliases'>[];
  readonly fields: readonly Pick<Row<'fields'>, 'id' | 'tier'>[];
  readonly problem_fields: readonly Row<'problem_fields'>[];
}

/** Finds which of our problems a paper names. */
export class Matcher {
  readonly #byNumber = new Map<number, string>();
  readonly #byName = new Map<string, string[]>();
  readonly #names: RegExp | null;

  constructor(data: NamedRows) {
    // The titles of findings are titles of papers. "The bystander problem" names no conjecture.
    // Titles in other fields, such as "Kepler-22 b", name no problem at all.
    const others = new Set(data.fields.filter((row) => row.tier !== 'formal').map((row) => row.id));
    const findings = new Set(
      data.problem_fields.filter((row) => others.has(row.field_id)).map((row) => row.problem_id),
    );
    const active = new Set(
      data.problems
        .filter((row) => row.lifecycle === 'active' && !findings.has(row.id))
        .map((row) => row.id),
    );
    const add = (problemId: string, title: string) => {
      for (const name of namesIn(title)) {
        const known = this.#byName.get(name) ?? [];
        if (!known.includes(problemId)) this.#byName.set(name, [...known, problemId]);
      }
    };
    for (const { id, title } of data.problems) if (active.has(id)) add(id, title);
    for (const { problem_id, alias, norm, kind } of data.aliases) {
      if (!active.has(problem_id)) continue;
      const number = kind === 'external_id' ? /^erdos (\d+)$/.exec(norm)?.[1] : undefined;
      if (number) this.#byNumber.set(Number(number), problem_id);
      else if (kind === 'name') add(problem_id, alias);
    }
    for (const [name, ids] of this.#byName)
      if (ids.length > MAX_PER_NAME) this.#byName.delete(name);
    // Longest first, so that "weak sunflower problem" is not read as a shorter name.
    const names = [...this.#byName.keys()].sort((a, b) => b.length - a.length);
    this.#names =
      names.length > 0
        ? new RegExp(
            `(?<!${DASH} )\\b(?:${names.map((name) => name.replaceAll(' ', ` (?:${DASH} )?`)).join('|')})\\b`,
            'g',
          )
        : null;
  }

  get names(): readonly string[] {
    return [...this.#byName.keys()];
  }

  #named(text: string): string[] {
    if (!this.#names) return [];
    const words = normalizeAlias(
      plain(text).replace(/(?<=\w)[-\u2010-\u2015]+(?=\w)/g, ` ${DASH} `),
    )
      .replace(/\b(\w+) s\b/g, '$1')
      .replace(/\bhypotheses\b/g, 'hypothesis')
      .replace(/\b(conjecture|problem|question)s\b/g, '$1');
    return [...words.matchAll(this.#names)].flatMap(
      ([name]) => this.#byName.get(name.replaceAll(` ${DASH} `, ' ')) ?? [],
    );
  }

  /**
   * A number is certain. A name is a lead: other questions can have the same one, and many
   * papers only build on a famous conjecture. So a name counts in a title, or in a sentence
   * of the abstract that speaks of a result and not of an assumption.
   */
  match(paper: { title: string; abstract: string; comments: string }): ProblemMatch[] {
    const { title, abstract, comments } = paper;
    const found = new Map<string, ProblemMatch['rule']>();
    for (const number of erdosNumbersIn(`${title} . ${abstract} . ${comments}`)) {
      const id = this.#byNumber.get(number);
      if (id) found.set(id, 'number');
    }
    const sentences = abstract
      .split(/(?<=[.?!])\s+(?=[A-Z$])/)
      .filter(
        (sentence) => RESULT.test(sentence.toLowerCase()) && !ASSUMED.test(sentence.toLowerCase()),
      );
    for (const id of [title, ...sentences].flatMap((text) => this.#named(text))) {
      if (!found.has(id)) found.set(id, 'name');
    }
    return [...found].map(([problemId, rule]) => ({ problemId, rule }));
  }
}

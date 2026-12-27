import type { PaperInput } from '@whatssettled/adapter-kit';
import { type Dataset, normalizeAlias } from '@whatssettled/core';

/** Words that say what kind of thing a title names, and nothing about which one. */
const EMPTY = new Set(
  `about all any are conjecture does every from hypothesis into problem question that the there
  their these this what when which with`.split(/\s+/),
);

/** How much of the weight of a problem's title has to be in the title of the paper. */
const IN_TITLE = 0.65;
/** The same for its title and abstract together. */
const IN_TEXT = 0.85;
/** Two common words of mathematics weigh less than this, and name nothing. */
const MIN_WEIGHT = 11;

function wordsOf(text: string): Set<string> {
  const words = normalizeAlias(text)
    .split(' ')
    .filter((word) => /^\p{L}{3,}$/u.test(word))
    .map((word) => word.replace(/s$/, ''));
  return new Set(words.filter((word) => !EMPTY.has(word)));
}

/**
 * Finds problems whose title says in other words, or in another order, what the title of a
 * paper says: "Halving lines in the plane" and "A power saving for planar halving lines". It
 * is wrong about half the time, so what it finds is only good for a reader to look at.
 */
export class TitleMatcher {
  readonly #titles: { problemId: string; words: Set<string> }[] = [];
  readonly #weights = new Map<string, number>();

  /** Looks only for the problems in `among`, but weighs words by all of them. */
  constructor(
    data: Pick<Dataset, 'problems' | 'aliases' | 'fields' | 'problem_fields'>,
    among: ReadonlySet<string>,
  ) {
    const formal = new Set(data.fields.filter((row) => row.tier === 'formal').map((row) => row.id));
    const inMathematics = new Set(
      data.problem_fields.filter((row) => formal.has(row.field_id)).map((row) => row.problem_id),
    );
    const names = new Map<string, string[]>();
    for (const { id, title, lifecycle } of data.problems) {
      if (lifecycle === 'active' && inMathematics.has(id)) names.set(id, [title]);
    }
    for (const { problem_id, alias, kind } of data.aliases) {
      if (kind === 'name') names.get(problem_id)?.push(alias);
    }
    const counts = new Map<string, number>();
    for (const [problemId, titles] of names) {
      const sets = titles.map(wordsOf);
      for (const word of new Set(sets.flatMap((words) => [...words]))) {
        counts.set(word, (counts.get(word) ?? 0) + 1);
      }
      if (!among.has(problemId)) continue;
      for (const words of sets) if (words.size > 1) this.#titles.push({ problemId, words });
    }
    for (const [word, count] of counts) this.#weights.set(word, Math.log(names.size / count));
  }

  /** The weight of the words that `text` has too. */
  #weigh(words: ReadonlySet<string>, text: ReadonlySet<string> = words): number {
    let sum = 0;
    for (const word of words) if (text.has(word)) sum += this.#weights.get(word) ?? 0;
    return sum;
  }

  match({
    title,
    abstract,
    part_of,
  }: Pick<PaperInput, 'title' | 'abstract' | 'part_of'>): string[] {
    const titles = [title, part_of ?? ''].map(wordsOf);
    const text = wordsOf(`${title} ${part_of ?? ''} ${abstract}`);
    const found = new Set<string>();
    for (const { problemId, words } of this.#titles) {
      const whole = this.#weigh(words);
      if (whole < MIN_WEIGHT || this.#weigh(words, text) < IN_TEXT * whole) continue;
      const best = Math.max(...titles.map((each) => this.#weigh(words, each)));
      if (best >= IN_TITLE * whole) found.add(problemId);
    }
    return [...found];
  }
}

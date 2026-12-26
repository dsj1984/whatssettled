import type { FactsInput } from './facts.ts';
import { type ListedQuestion, listedFacts } from './wikipedia.ts';

/**
 * What the readers of optimization libraries share. Each entry of such a library is one
 * planning problem with its numbers filled in, and the question is which plan is the best.
 */

export interface BestSolution {
  readonly key: string;
  readonly title: string;
  readonly names: readonly string[];
  readonly question: string;
  readonly subfield: string;
  readonly isSolved: boolean;
  /** The word of the library. */
  readonly word: string;
  readonly url: string;
  /** When it was settled, where the library says so. */
  readonly on?: string | null;
  /** What is known of the best value, as a sentence. */
  readonly answer: string | null;
  readonly facts: NonNullable<ListedQuestion['facts']>;
  /** The library is no longer kept up, so somebody may have settled an open entry since. */
  readonly isOldList?: boolean;
  /** The entries, for a page about a set of planning problems. */
  readonly topic?: ListedQuestion['topic'];
}

/** Nobody knows the best plan until somebody proves that no other plan can beat it. */
export function bestSolutionFacts(problem: BestSolution): FactsInput {
  const { isSolved, answer, facts, isOldList, topic, ...rest } = problem;
  const open = isOldList ? 'stated_open' : 'open';
  return listedFacts({
    ...rest,
    ...(topic ? { topic } : {}),
    label: 'The question',
    tier: 'formal',
    value: isSolved ? 'solved_unspecified' : open,
    article: problem.url,
    facts: [
      ...(answer ? [{ name: isSolved ? 'The answer' : 'Best known so far', value: answer }] : []),
      ...facts,
    ],
  });
}

/** "102183.505325" becomes "102,183.5053". Anything that is no plain number stays as it is. */
export function readableNumber(text: string): string {
  if (!/^-?\d+(?:\.\d+)?$/.test(text)) return text;
  // Solvers print more digits than they can vouch for, such as 2712.999999999999 for 2713.
  const format = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 10 });
  return format.format(Number(text)).replace('-', '−');
}

/** "1 thing" or "1,024 things". */
export function countOf(count: number, thing: string): string {
  return `${count.toLocaleString('en-US')} ${thing}${count === 1 ? '' : 's'}`;
}

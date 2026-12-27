import { normalizeAlias, type Problem, type Statement } from '@whatssettled/core';
import type { SiteIndex } from './dataset.ts';
import { headlineOf, isOpen, leadStatements } from './status.ts';

/** They say what kind of thing a name stands for, and no more. */
const KINDS = new Set(['conjecture', 'problem', 'question', 'hypothesis', 'theorem', 'the', 'of']);

/** "Legendre's conjecture" and "Legendre conjecture" are one name, and so are plurals. */
const wordsOf = (name: string) =>
  normalizeAlias(name.replace(/['’]s\b/g, ''))
    .split(' ')
    .map((word) => word.replace(/(?<=\w{3})s$/, ''))
    .filter((word) => word && !KINDS.has(word));

/** The part named like the page. Null when none is, or several are. */
export function namesake<T extends { label: string }>(
  title: string,
  parts: readonly T[],
): T | null {
  const inTitle = wordsOf(title);
  const named = parts.filter(({ label }) => {
    let from = 0;
    return wordsOf(label).every((word) => {
      from = inTitle.indexOf(word, from) + 1;
      return from > 0;
    });
  });
  const [part] = named;
  // The rest of a title often says more, but it opens with the name. "Conjecture 1" has none.
  return part && named.length === 1 && wordsOf(part.label)[0] === inTitle[0] ? part : null;
}

/**
 * The part that a page is about. No source says so, and the first part can be a side
 * result, so this is null unless a person ordered the parts (curation/featured.yaml) or
 * the name of one part is the name of the page.
 */
export function mainPart(index: SiteIndex, problem: Problem): Statement | null {
  const parts = leadStatements(index, problem.id);
  const [first] = parts;
  if (!first) return null;
  if (parts.length === 1 || problem.featured_rank !== null) return first;
  return namesake(problem.title, parts);
}

/** Its group leads the page. If we cannot tell, what is open does: a reader takes the first line for the answer. */
export function opensWithOpen(index: SiteIndex, problem: Problem): boolean {
  const main = mainPart(index, problem);
  return !main || isOpen(headlineOf(index, main).headline_rule);
}

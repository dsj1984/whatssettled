import { namesake, type Problem, type Statement } from '@whatssettled/core';
import type { SiteIndex } from './dataset.ts';
import { headlineOf, isOpen, leadStatements } from './status.ts';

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

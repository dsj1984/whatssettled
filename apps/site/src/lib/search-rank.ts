import type { ProblemItem } from './lists.ts';

/** What the search index stores for each problem. */
export interface SearchItem extends ProblemItem {
  /** Normalized names, numbers and identifiers. */
  terms: string[];
  featured: boolean;
}

/** An exact name comes first, then a title match, then a match in the text. */
function tier(item: SearchItem, query: string): number {
  if (item.terms.includes(query)) return 0;
  const words = query.split(' ');
  const inTitle = item.title.toLowerCase();
  return words.every((word) => inTitle.includes(word)) ? 1 : 2;
}

/** Keeps the index's own order inside each tier, with featured problems first. */
export function rankResults(items: readonly SearchItem[], query: string): SearchItem[] {
  return items.toSorted(
    (a, b) => tier(a, query) - tier(b, query) || Number(b.featured) - Number(a.featured),
  );
}

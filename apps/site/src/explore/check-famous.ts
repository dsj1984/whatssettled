import { normalizeAlias } from '@whatssettled/core/text';
import { OUR_ID } from './build.ts';
import type { Catalog } from './catalog.ts';

// Holds search to famous questions in the words of a reader. They are in famous-questions.json:
// `famous` has the 100 of an outside review of 2026-12-27, and `others` more that we thought of.

/** A page by its ID, or by its title when it has no ID yet. */
type PageName = string;

export interface FamousQuestion {
  question: string;
  /** Pages that answer it. Empty while the site has none. */
  pages: PageName[];
  /** The first is how anybody would say it, the second is the usual term. Then more. */
  searches: string[];
}
export interface FamousQuestions {
  famous: FamousQuestion[];
  others: { search: string; pages: PageName[] }[];
}

/** A reader looks at about this many results. */
const LOOKED_AT = 5;
/**
 * Shares of the searches that must lead to a page. Not all of them, because new pages arrive
 * daily and a few can come first with good reason.
 */
export const FLOORS = { everyday: 0.95, formal: 0.95, all: 0.9, others: 0.85 } as const;
type Kind = keyof typeof FLOORS;

export interface Report {
  scores: Record<Kind, { found: number; asked: number }>;
  /** Searches that did not lead to their page, and what came first instead. */
  missed: { search: string; first: string[] }[];
  /** Questions that no page answers yet. */
  withoutPage: string[];
  passes: boolean;
}

export async function checkFamous(catalog: Catalog, asked: FamousQuestions): Promise<Report> {
  const count = () => ({ found: 0, asked: 0 });
  const scores = { everyday: count(), formal: count(), all: count(), others: count() };
  const missed: Report['missed'] = [];
  const withoutPage: string[] = [];

  const firstOf = async (search: string) =>
    catalog.rows((await catalog.search(search)).rows.subarray(0, LOOKED_AT));
  /**
   * The IDs that these pages have now. A page that joined another is found by its old ID, and one
   * named by its title counts from the day that it is on the site.
   */
  const idsOf = async (pages: readonly PageName[]) => {
    const ids = pages.map(async (page) => {
      if (OUR_ID.test(page)) return (await firstOf(page))[0]?.id ?? page;
      const title = normalizeAlias(page);
      return (await firstOf(page)).find((row) => normalizeAlias(row.title) === title)?.id;
    });
    return new Set((await Promise.all(ids)).filter((id) => id !== undefined));
  };
  const ask = async (search: string, ids: ReadonlySet<string>, kinds: readonly Kind[]) => {
    const rows = await firstOf(search);
    const isFound = rows.some((row) => ids.has(row.id));
    for (const kind of kinds) {
      scores[kind].asked++;
      if (isFound) scores[kind].found++;
    }
    if (!isFound) missed.push({ search, first: rows.map((row) => row.title) });
  };

  for (const { question, pages, searches } of asked.famous) {
    const ids = await idsOf(pages);
    if (ids.size === 0) {
      withoutPage.push(question);
      continue;
    }
    for (const [i, search] of searches.entries()) {
      const first = (['everyday', 'formal'] as const)[i];
      await ask(search, ids, first ? [first, 'all'] : ['all']);
    }
  }
  for (const { search, pages } of asked.others) {
    await ask(search, await idsOf(pages), ['others']);
  }

  const passes = (Object.keys(FLOORS) as Kind[]).every(
    (kind) => scores[kind].found >= FLOORS[kind] * scores[kind].asked,
  );
  return { scores, missed, withoutPage, passes };
}

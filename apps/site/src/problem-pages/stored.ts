import type { PrizeLine } from '../lib/lists.ts';
import type { ProblemPage } from '../lib/problem-page.ts';
import type { RelatedGroup } from '../lib/related.ts';
import type { SiteInfo } from '../lib/site-info.ts';

// The files that the build writes and the Worker reads, to answer for any
// problem page that is not a file. Both sides are deployed together.

/** Below the site root. The packs are in this folder. */
export const PROBLEM_PAGES = '/data/pages';
export const PAGES_META = `${PROBLEM_PAGES}/meta.json`;

/** Everything that is printed on a problem page and on no other. */
export interface ProblemView {
  page: ProblemPage;
  prizes: PrizeLine[];
  related: RelatedGroup[];
  /** Path of the picture shown beside a link to the page. */
  preview: string;
}

/** What is stored for each problem ID: a page, or where a merged problem went. */
export type StoredPage = { view: ProblemView } | { movedTo: string };

export interface PagesMeta {
  /** Changes when any page does. */
  build: string;
  info: SiteInfo;
  packs: number;
  /** The headers that public/_headers gives to every file. */
  headers: Record<string, string>;
}

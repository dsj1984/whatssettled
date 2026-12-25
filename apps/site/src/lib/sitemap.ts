import { problemPath } from '@whatssettled/core';
import { AREAS } from './areas.ts';
import type { SiteIndex } from './dataset.ts';
import { activeProblems, familyGroups, fieldGroups, statusGroups, withGroups } from './lists.ts';

/** The most that search engines read from one file is 50,000. */
const ADDRESSES_PER_PART = 40_000;

/** Every address for search engines, cut into files. */
export function sitemapParts(index: SiteIndex): string[][] {
  const paths = [
    '/',
    '/browse',
    '/disagreements',
    '/settled',
    '/waits',
    '/changes',
    ...AREAS.map(({ slug }) => `/changes/${slug}`),
    '/changes/ours',
    '/how-it-works',
    '/how-it-works/corrections',
    '/sources',
    '/api',
    '/about',
    '/donate',
    ...[
      ...fieldGroups(index),
      ...familyGroups(index),
      ...statusGroups(index),
      ...withGroups(index),
    ].map((group) => `/browse/${group.path}`),
    ...activeProblems(index).map(problemPath),
  ];
  return Array.from({ length: Math.ceil(paths.length / ADDRESSES_PER_PART) }, (_, i) =>
    paths.slice(i * ADDRESSES_PER_PART, (i + 1) * ADDRESSES_PER_PART),
  );
}

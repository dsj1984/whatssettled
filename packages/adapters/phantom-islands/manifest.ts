import { defineManifest } from '@whatssettled/adapter-kit';

export const ARTICLES = 'https://en.wikipedia.org/wiki/';

export const manifest = defineManifest({
  id: 'phantom-islands',
  name: 'Wikipedia’s list of phantom islands',
  homeUrl: `${ARTICLES}List_of_phantom_islands`,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  // Wikipedia refuses a reader that asks for several long pages in a row.
  minIntervalMs: 10_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  file: { url: `${ARTICLES}List_of_phantom_islands` },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: the names, the years and links. No text is copied',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'Wikipedia contributors, its list of phantom islands',
  stores: ['title', 'year'],
});

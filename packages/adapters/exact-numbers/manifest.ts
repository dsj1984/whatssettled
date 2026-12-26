import { defineManifest } from '@whatssettled/adapter-kit';

const ARTICLES = 'https://en.wikipedia.org/wiki/';
export const PAGES = {
  ramsey: `${ARTICLES}Ramsey's_theorem`,
  sorting: `${ARTICLES}Sorting_network`,
  ruler: `${ARTICLES}Golomb_ruler`,
  kissing: `${ARTICLES}Kissing_number`,
} as const;
export type Kind = keyof typeof PAGES;

export const manifest = defineManifest({
  id: 'exact-numbers',
  name: 'Wikipedia’s tables of exact numbers',
  homeUrl: PAGES.ramsey,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  // Wikipedia refuses a reader that asks for several long pages in a row.
  minIntervalMs: 10_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  file: { urls: Object.values(PAGES) },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: numbers, bounds, years and names. No text is copied',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'Wikipedia contributors, on Ramsey’s theorem, sorting networks, Golomb rulers and kissing numbers',
  stores: ['title', 'kind', 'size', 'other', 'low', 'high', 'year', 'proved_by'],
});

import { defineManifest } from '@whatssettled/adapter-kit';

export const ARTICLES = 'https://en.wikipedia.org/wiki/';
export const LOST = [
  'List_of_lost_films',
  'List_of_lost_silent_films_(1910–1914)',
  'List_of_lost_silent_films_(1915–1919)',
  'List_of_lost_silent_films_(1920–1924)',
  'List_of_lost_silent_films_(1925–1929)',
] as const;
export const FOUND = 'List_of_rediscovered_films';

export const manifest = defineManifest({
  id: 'lost-films',
  name: 'Wikipedia’s lists of lost and rediscovered films',
  homeUrl: `${ARTICLES}List_of_lost_films`,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  // Wikipedia refuses a reader that asks for several long pages in a row.
  minIntervalMs: 10_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['interpretive'],
  file: { urls: [...LOST, FOUND].map((page) => ARTICLES + page) },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: the film, its year, its director and links. No text is copied',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'Wikipedia contributors, its lists of lost and rediscovered films',
  stores: ['title', 'list', 'year', 'director', 'status'],
});

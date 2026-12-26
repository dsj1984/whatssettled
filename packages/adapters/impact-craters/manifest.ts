import { defineManifest } from '@whatssettled/adapter-kit';

export const ARTICLES = 'https://en.wikipedia.org/wiki/';
export const CONFIRMED = 'List_of_impact_structures_on_Earth';
export const POSSIBLE = 'List_of_possible_impact_structures_on_Earth';

export const manifest = defineManifest({
  id: 'impact-craters',
  name: 'Wikipedia’s lists of impact craters',
  homeUrl: ARTICLES + POSSIBLE,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  // Wikipedia refuses a reader that asks for several long pages in a row.
  minIntervalMs: 10_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  file: { urls: [ARTICLES + CONFIRMED, ARTICLES + POSSIBLE] },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: names, places, sizes and links. No text is copied',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'Wikipedia contributors, its lists of confirmed and of possible impact structures',
  stores: ['title', 'list', 'word', 'place', 'country', 'diameter'],
});

import { defineManifest } from '@whatssettled/adapter-kit';
import { QUESTIONS, SHIPS, TREASURES } from './names.ts';

export const ARTICLES = 'https://en.wikipedia.org/wiki/';

export const manifest = defineManifest({
  id: 'history-lists',
  name: 'Wikipedia’s lists of lost things and disputed works',
  homeUrl: `${ARTICLES}Category:Authorship_debates`,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  // Wikipedia refuses a reader that asks for several long pages in a row.
  minIntervalMs: 10_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['interpretive'],
  file: { urls: [SHIPS, TREASURES, ...Object.keys(QUESTIONS)].map((page) => ARTICLES + page) },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: what is listed, the year and links. No text is copied',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution:
    'Wikipedia contributors, its lists of missing ships and treasures and four categories',
  stores: ['title', 'list', 'year'],
});

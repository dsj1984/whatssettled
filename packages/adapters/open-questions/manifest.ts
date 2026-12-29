import { defineManifest } from '@whatssettled/adapter-kit';
import { ENTRIES } from './names.ts';

export const ARTICLES = 'https://en.wikipedia.org/wiki/';

export const manifest = defineManifest({
  id: 'open-questions',
  name: 'Wikipedia’s lists of unsolved problems',
  homeUrl: `${ARTICLES}Lists_of_problems`,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  // Wikipedia refuses a reader that asks for several long pages in a row.
  minIntervalMs: 10_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal', 'empirical', 'computational', 'interpretive'],
  file: { urls: Object.keys(ENTRIES).map((article) => ARTICLES + article) },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: which questions are listed, and links. No text is copied',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Wikipedia contributors, the lists of unsolved problems by field',
  stores: ['title', 'list'],
});

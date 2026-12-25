import { defineManifest } from '@whatssettled/adapter-kit';
import { ENTRIES, LIST } from './names.ts';

export const ARTICLES = 'https://en.wikipedia.org/wiki/';

export const manifest = defineManifest({
  id: 'computing-questions',
  name: 'Wikipedia’s list of unsolved problems in computer science',
  homeUrl: ARTICLES + LIST,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  // Wikipedia refuses a reader that asks for several long pages in a row.
  minIntervalMs: 10_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  file: { urls: Object.keys(ENTRIES).map((article) => ARTICLES + article) },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: which questions are listed, and links. No text is copied',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'Wikipedia contributors, “List of unsolved problems in computer science”',
  stores: ['title', 'list'],
});

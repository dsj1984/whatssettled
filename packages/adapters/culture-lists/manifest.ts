import { defineManifest } from '@whatssettled/adapter-kit';
import { QUESTIONS } from './names.ts';

export const ARTICLES = 'https://en.wikipedia.org/wiki/';

export const manifest = defineManifest({
  id: 'culture-lists',
  name: 'Wikipedia’s lists on philosophy, religion, music, books and art',
  homeUrl: `${ARTICLES}Category:Philosophical_problems`,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  // Wikipedia refuses a reader that asks for several long pages in a row.
  minIntervalMs: 10_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['interpretive'],
  file: { urls: Object.keys(QUESTIONS).map((page) => ARTICLES + page) },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: what is listed, who made it and links. No text is copied',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution:
    'Wikipedia contributors, its categories of philosophical problems, of religious hoaxes and of doubtful, forged and lost works',
  stores: ['title', 'list'],
});

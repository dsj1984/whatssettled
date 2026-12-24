import { defineManifest } from '@whatssettled/adapter-kit';

const ARTICLE = 'https://en.wikipedia.org/wiki/';

export const manifest = defineManifest({
  id: 'famous-lists',
  name: 'Wikipedia’s pages on famous problem lists',
  homeUrl: `${ARTICLE}Lists_of_problems`,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  file: {
    urls: [
      `${ARTICLE}Hilbert's_problems`,
      `${ARTICLE}Smale's_problems`,
      `${ARTICLE}Thurston's_24_questions`,
      `${ARTICLE}Simon_problems`,
    ],
  },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: numbers, whether solved, by whom and the year. No text is copied',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution:
    'Wikipedia contributors, “Hilbert’s problems”, “Smale’s problems”, “Thurston’s 24 questions” and “Simon problems”',
  stores: ['title', 'by', 'years'],
});

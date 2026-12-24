import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'solved-games',
  name: 'Wikipedia’s list of solved games',
  homeUrl: 'https://en.wikipedia.org/wiki/Solved_game',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['computational'],
  file: { url: 'https://en.wikipedia.org/wiki/Solved_game' },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: names, how it was solved, the year and links. No text is copied',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Wikipedia contributors, “Solved game”',
  stores: ['title', 'how', 'year'],
});

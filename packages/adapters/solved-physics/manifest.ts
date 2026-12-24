import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'solved-physics',
  name: 'Wikipedia’s list of solved physics problems',
  homeUrl: 'https://en.wikipedia.org/wiki/List_of_unsolved_problems_in_physics',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  file: { url: 'https://en.wikipedia.org/wiki/List_of_unsolved_problems_in_physics' },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: names, years and links. No text is copied',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Wikipedia contributors, “List of unsolved problems in physics”',
  stores: ['title', 'years', 'section'],
});

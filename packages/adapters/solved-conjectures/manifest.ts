import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'solved-conjectures',
  name: 'Wikipedia’s list of conjectures',
  homeUrl: 'https://en.wikipedia.org/wiki/List_of_conjectures',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  file: { url: 'https://en.wikipedia.org/wiki/List_of_conjectures' },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: names, who proved it, the year and links. No text is copied',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Wikipedia contributors, “List of conjectures”',
  stores: ['title', 'result', 'by', 'year', 'field'],
});

import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'deciphered-scripts',
  name: 'Wikipedia’s timeline of decipherments',
  homeUrl: 'https://en.wikipedia.org/wiki/Decipherment',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['interpretive'],
  file: { url: 'https://en.wikipedia.org/wiki/Decipherment' },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: names, who deciphered it, the year and links. No text is copied',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Wikipedia contributors, “Decipherment”',
  stores: ['title', 'by', 'year'],
});

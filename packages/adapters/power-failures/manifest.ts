import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'power-failures',
  name: 'Wikipedia’s articles about major blackouts',
  homeUrl: 'https://en.wikipedia.org/wiki/List_of_major_power_outages',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Blackouts that are over, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/power-failures/answers', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: the cause in a few words, and links. The questions are ours',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'Wikipedia contributors, its articles about major blackouts',
  stores: [
    'title',
    'agency',
    'agency_id',
    'decided',
    'details',
    'entry',
    'list',
    'quote',
    'subfield',
    'topic',
    'verdict',
    'word',
  ],
});

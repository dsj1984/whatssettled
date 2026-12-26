import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'road-safety',
  name: 'US reviews of road safety measures',
  homeUrl: 'https://cmfclearinghouse.fhwa.dot.gov/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // A finished edition and a dated copy of the clearinghouse. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/road-safety/answers', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as works of the United States government. The questions are ours',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://cmfclearinghouse.fhwa.dot.gov/about.php',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'US National Highway Traffic Safety Administration and US Federal Highway Administration',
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

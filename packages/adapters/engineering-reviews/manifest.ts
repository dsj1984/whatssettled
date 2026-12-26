import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'engineering-reviews',
  name: 'Studies of engineering, buildings and transport',
  homeUrl: 'https://europepmc.org/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The conclusions of finished papers, copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/engineering-reviews/results', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Each page names and links its paper',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://europepmc.org/Copyright',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'The authors of 119 papers, each named on its page',
  stores: [
    'title',
    'authors',
    'doi',
    'finding',
    'published',
    'replaces',
    'result',
    'review',
    'subfield',
    'topic',
    'word',
  ],
});

import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'chemical-accidents',
  name: 'US Chemical Safety Board',
  homeUrl: 'https://www.csb.gov/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Closed investigations, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/chemical-accidents/answers', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as works of the United States government. The questions are ours, and so are words in square brackets',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.csb.gov/disclaimers/legal-affairs-foia/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'US Chemical Safety Board',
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

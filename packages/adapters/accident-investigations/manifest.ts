import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'accident-investigations',
  name: 'US National Transportation Safety Board',
  homeUrl: 'https://www.ntsb.gov/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Closed investigations, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/accident-investigations/answers', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as works of the United States government. The questions are ours, and so are words in square brackets',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.ntsb.gov/about/Policies/Pages/web_disclaimer.aspx',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'US National Transportation Safety Board',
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

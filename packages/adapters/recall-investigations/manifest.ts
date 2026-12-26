import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'recall-investigations',
  name: 'US vehicle safety investigations (NHTSA)',
  homeUrl: 'https://www.nhtsa.gov/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/recall-investigations/lists', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as works of the United States government. Names are written in our style',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl:
      'https://catalog.data.gov/dataset/nhtsas-office-of-defects-investigation-odi-investigations',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'US National Highway Traffic Safety Administration',
  stores: [
    'title',
    'base',
    'decided',
    'details',
    'group',
    'heading',
    'list',
    'lists',
    'note',
    'subfield',
    'word',
  ],
});

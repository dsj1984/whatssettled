import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'england-waters',
  name: 'Environment Agency, England',
  homeUrl: 'https://environment.data.gov.uk/catchment-planning/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/england-waters/lists', extensions: ['.json'] },
  license: {
    spdx: 'OGL-UK-3.0',
    note: 'Sorted by catchment. The names of the lists are ours',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: '© Environment Agency copyright and/or database right 2026. All rights reserved',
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

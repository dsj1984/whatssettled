import { defineManifest } from '@whatssettled/adapter-kit';

export const FAULTS = 'https://doi.org/10.5066/F7S75FJM';

export const manifest = defineManifest({
  id: 'us-faults',
  name: 'Faults that move in the United States (USGS)',
  homeUrl: FAULTS,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The edition of 2020, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/us-faults/lists', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'U.S. Geological Survey, Quaternary Fault and Fold Database of the United States',
  stores: ['title', 'class', 'places', 'age', 'sense', 'namesake'],
});

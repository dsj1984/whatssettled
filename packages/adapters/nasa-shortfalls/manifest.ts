import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'nasa-shortfalls',
  name: "NASA's list of missing space technology",
  homeUrl: 'https://www.nasa.gov/spacetechpriorities/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // One edition of the list, copied once. A page gives its date, so nothing needs to be kept up.
  file: { dir: 'packages/adapters/nasa-shortfalls/list', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: '2026 Civil Space Shortfalls, NASA Space Technology Mission Directorate',
  stores: ['title', 'released', 'shortfall'],
});

import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'knotinfo',
  name: 'KnotInfo',
  homeUrl: 'https://knotinfo.org/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  // Copied once from the download of 2026-12-13, which is 27 MB for the few columns we need.
  file: { dir: 'packages/adapters/knotinfo/table', extensions: ['.csv'] },
  license: {
    spdx: null,
    note: 'No license stated. Facts only: names and invariants of knots',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://knotinfo.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'Charles Livingston and Allison H. Moore, KnotInfo, knotinfo.org',
  stores: [
    'title',
    'crossings',
    'is_alternating',
    'signature',
    'genus',
    'unknotting',
    'slice_genus',
  ],
});

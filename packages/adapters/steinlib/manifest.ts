import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'steinlib',
  name: 'SteinLib',
  homeUrl: 'https://steinlib.zib.de/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  // Copied once on 2026-12-26. The library was last changed in 2015.
  file: { dir: 'packages/adapters/steinlib/tables', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'No license stated. Facts only: names, sizes and lengths of networks',
    checkedAt: '2026-12-26',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-26' },
  attribution: 'SteinLib, Zuse Institute Berlin, steinlib.zib.de',
  stores: ['title', 'networks'],
});

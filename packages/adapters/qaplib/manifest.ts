import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'qaplib',
  name: 'QAPLIB',
  homeUrl: 'https://coral.ise.lehigh.edu/data-sets/qaplib/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  // Copied once on 2026-12-26. The list itself has hardly changed for years.
  file: { dir: 'packages/adapters/qaplib/tables', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'No license stated. Facts only: names, sizes, costs and bounds',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://coral.ise.lehigh.edu/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'QAPLIB, Lehigh University, coral.ise.lehigh.edu',
  stores: ['title', 'size', 'family', 'best', 'bound', 'proved', 'word'],
});

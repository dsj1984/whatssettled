import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'particle-measurements',
  name: 'Particle measurements that do not agree',
  homeUrl: 'https://pdg.lbl.gov/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // One edition of the tables, copied once. A page gives its year, so nothing needs to be kept up.
  file: { dir: 'packages/adapters/particle-measurements/list', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Stated in the database that the Particle Data Group offers for download',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://pdg.lbl.gov/2026/api/index.html',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'Particle Data Group, Review of Particle Physics (2026)',
  stores: [
    'title',
    'average',
    'edition',
    'highest',
    'lowest',
    'measurements',
    'quantity',
    'scale',
    'years',
  ],
});

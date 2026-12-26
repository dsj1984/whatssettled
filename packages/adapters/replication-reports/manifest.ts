import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'replication-reports',
  name: 'Reports of the Institute for Replication',
  homeUrl: 'https://zenodo.org/communities/i4r-reports/records',
  role: 'index',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  pages: 'papers',
  tiers: ['empirical'],
  // The reports up to December 2026, read once.
  file: { dir: 'packages/adapters/replication-reports/results', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Creative Commons Attribution 4.0, as every report says at Zenodo',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://zenodo.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'The Institute for Replication and the authors of each report',
  stores: ['title', 'authors', 'openalex', 'repeats', 'year'],
});

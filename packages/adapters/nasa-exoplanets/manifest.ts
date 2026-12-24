import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'nasa-exoplanets',
  name: 'NASA Exoplanet Archive',
  homeUrl: 'https://exoplanetarchive.ipac.caltech.edu',
  role: 'registry',
  kind: 'file',
  state: 'shadow',
  cadence: 'daily',
  minIntervalMs: 5000,
  staleAfterHours: 72,
  upstream: null,
  tiers: ['empirical'],
  file: { url: 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync' },
  license: {
    spdx: null,
    note: 'Free to use with an acknowledgement. Only names, statuses, a few measured values and references are stored',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://exoplanetarchive.ipac.caltech.edu/docs/acknowledge.html',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution:
    'NASA Exoplanet Archive, operated by the California Institute of Technology under contract with NASA under the Exoplanet Exploration Program',
  stores: [
    'title',
    'status',
    'names',
    'star',
    'period_days',
    'method',
    'facility',
    'year',
    'papers',
    'discovery',
    'refutations',
  ],
});

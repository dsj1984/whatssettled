import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'exoplanet-eu',
  name: 'Extrasolar Planets Encyclopaedia',
  homeUrl: 'https://exoplanet.eu/home/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'daily',
  minIntervalMs: 5000,
  staleAfterHours: 96,
  upstream: null,
  tiers: ['empirical'],
  // Without `query_f`, the file holds the confirmed planets alone.
  file: { url: 'https://exoplanet.eu/catalog/csv/?query_f=' },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Only names, statuses and a few values are stored',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://exoplanet.eu/readme/',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'The Extrasolar Planets Encyclopaedia, exoplanet.eu',
  stores: [
    'title',
    'status',
    'too_heavy',
    'names',
    'keys',
    'star',
    'period_days',
    'method',
    'year',
    'published',
  ],
});

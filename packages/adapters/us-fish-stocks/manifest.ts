import { defineManifest } from '@whatssettled/adapter-kit';

export const REPORT = 'https://www.fisheries.noaa.gov/s3/2026-10/2025-sos-stock-status-tables.pdf';

export const manifest = defineManifest({
  id: 'us-fish-stocks',
  name: 'NOAA Fisheries',
  homeUrl:
    'https://www.fisheries.noaa.gov/national/population-assessments/fishery-stock-status-updates',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once, from the yearly report. Each page names its year.
  file: { dir: 'packages/adapters/us-fish-stocks/lists', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2027-01-02',
  },
  access: {
    termsUrl: 'https://www.noaa.gov/disclaimer',
    robotsAllowed: true,
    checkedAt: '2027-01-02',
  },
  attribution: 'NOAA Fisheries, Status of Stocks 2025',
  stores: ['title', 'overfished', 'overfishing', 'plan', 'ratio', 'stock'],
});

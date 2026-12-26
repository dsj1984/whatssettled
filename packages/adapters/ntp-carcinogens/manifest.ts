import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'ntp-carcinogens',
  name: 'US Report on Carcinogens',
  homeUrl: 'https://ntp.niehs.nih.gov/whatwestudy/assessments/cancer/roc',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/ntp-carcinogens/results', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.niehs.nih.gov/about/od/ocpl/policies',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'National Toxicology Program, 15th Report on Carcinogens (2021)',
  stores: ['listing', 'name', 'published', 'title'],
});

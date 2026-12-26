import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'epa-iris',
  name: 'EPA IRIS',
  homeUrl: 'https://www.epa.gov/iris',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/epa-iris/results', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.epa.gov/web-policies-and-procedures',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'U.S. Environmental Protection Agency, Integrated Risk Information System',
  stores: ['guideline', 'name', 'ratings', 'title', 'updated'],
});

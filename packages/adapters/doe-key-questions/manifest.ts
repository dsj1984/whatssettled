import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'doe-key-questions',
  name: 'Research needs of the US Department of Energy',
  homeUrl: 'https://science.osti.gov/bes/Community-Resources/Reports',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Summaries of finished workshops, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/doe-key-questions/reports', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://www.energy.gov/web-policies',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'Office of Basic Energy Sciences, US Department of Energy',
  stores: ['title', 'report', 'subfield', 'topic', 'year'],
});

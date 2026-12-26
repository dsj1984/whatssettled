import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'dietary-guidelines',
  name: 'US Dietary Guidelines Advisory Committee',
  homeUrl: 'https://www.dietaryguidelines.gov/2025-advisory-committee-report',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/dietary-guidelines/results', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.dietaryguidelines.gov/about-us',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'Scientific Report of the 2025 Dietary Guidelines Advisory Committee',
  stores: ['finding', 'grade', 'published', 'report', 'subfield', 'title', 'topic', 'url'],
});

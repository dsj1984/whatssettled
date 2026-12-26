import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'livertox',
  name: 'LiverTox',
  homeUrl: 'https://www.ncbi.nlm.nih.gov/books/NBK547852/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/livertox/results', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.ncbi.nlm.nih.gov/books/NBK547852/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'LiverTox, National Institute of Diabetes and Digestive and Kidney Diseases',
  stores: ['category', 'group', 'name', 'published', 'title', 'use'],
});

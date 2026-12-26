import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'medical-reversals',
  name: 'Medical practices that trials overturned',
  homeUrl: 'https://doi.org/10.7554/eLife.45183',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The table of one finished review, copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/medical-reversals/results', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Each page names and links the review, and names the trial',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://elifesciences.org/terms',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'Herrera-Perez et al. (2019), eLife 8, e45183',
  stores: [
    'title',
    'authors',
    'doi',
    'finding',
    'published',
    'result',
    'review',
    'subfield',
    'topic',
    'trial',
    'word',
  ],
});

import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'culture-answers',
  name: 'Research papers on history, museums and conservation',
  homeUrl: 'https://doi.org',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['interpretive', 'empirical'],
  // Answers of finished papers, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/culture-answers/answers', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Each file links its paper. The questions and the short answers are in our words, with a sentence of the paper beside them',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://creativecommons.org/licenses/by/4.0/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'The authors of each article, who are named on its pages',
  stores: [
    'title',
    'agency',
    'agency_id',
    'decided',
    'details',
    'entry',
    'list',
    'quote',
    'subfield',
    'topic',
    'verdict',
    'word',
  ],
});

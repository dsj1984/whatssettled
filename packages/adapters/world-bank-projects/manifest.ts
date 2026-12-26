import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'world-bank-projects',
  name: 'World Bank Independent Evaluation Group',
  homeUrl: 'https://ieg.worldbankgroup.org',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/world-bank-projects/answers', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'CC BY 4.0, as the page of the dataset says. The questions and the short answers are ours',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl:
      'https://financesone.worldbank.org/ieg-world-bank-project-performance-ratings/DS00053',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'World Bank Independent Evaluation Group, IEG World Bank Project Performance Ratings. CC BY 4.0',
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

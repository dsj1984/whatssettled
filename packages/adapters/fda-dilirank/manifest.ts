import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'fda-dilirank',
  name: 'FDA ranking of drugs that harm the liver',
  homeUrl:
    'https://www.fda.gov/science-research/liver-toxicity-knowledge-base-ltkb/drug-induced-liver-injury-rank-dilirank-20-dataset',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/fda-dilirank/results', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.fda.gov/about-fda/about-website/website-policies',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'US Food and Drug Administration, DILIrank 2.0',
  stores: ['concern', 'label', 'name', 'published', 'title'],
});

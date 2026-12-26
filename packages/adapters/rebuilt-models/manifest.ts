import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'rebuilt-models',
  name: 'ReScience C',
  homeUrl: 'https://rescience.github.io/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The conclusions of finished papers, copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/rebuilt-models/results', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Each page names and links its paper',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://rescience.github.io/faq/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'ReScience C, and the authors of each paper',
  stores: [
    'title',
    'authors',
    'doi',
    'effect',
    'finding',
    'participants',
    'published',
    'result',
    'review',
    'studies',
    'subfield',
    'topic',
    'word',
  ],
});

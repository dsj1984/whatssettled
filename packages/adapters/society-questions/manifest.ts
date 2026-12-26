import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'society-questions',
  name: 'Open questions about society in research papers',
  homeUrl: 'https://europepmc.org',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Questions in finished papers, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/society-questions/papers', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Each file names its paper and the version of the license. Words in square brackets replace an abbreviation, and a subject before a colon is ours. A question with a quote beside it is in our words',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://europepmc.org/Copyright',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'The authors of each article, who are named on its pages',
  stores: [
    'title',
    'authors',
    'doi',
    'paper',
    'published',
    'quote',
    'subfield',
    'topic',
    'word',
    'year',
  ],
});

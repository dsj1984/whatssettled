import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'chemistry-questions',
  name: 'Open questions in papers on chemistry and materials',
  homeUrl: 'https://europepmc.org',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Finished papers, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/chemistry-questions/papers', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Each file names its paper and the version of the license. Words in square brackets are ours, and so is a subject before a colon. References are left out of quotes',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://europepmc.org/Copyright',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'The authors of each paper, who are named on its pages',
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

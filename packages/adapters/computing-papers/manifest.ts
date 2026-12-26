import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'computing-papers',
  name: 'Open questions of computing and AI in papers and workshop reports',
  homeUrl: 'https://drops.dagstuhl.de',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['computational', 'empirical', 'formal', 'security'],
  // Questions in finished papers, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/computing-papers/papers', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Each file names its paper and the version of the license. Words in square brackets are ours, and so is a subject before a colon. Where a paper only states that something is open, the question is ours and its sentence is quoted',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://drops.dagstuhl.de/docs/imprint',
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

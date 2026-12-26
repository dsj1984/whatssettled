import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'earth-questions',
  name: 'Open questions of the Earth and farming in articles',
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
  file: { dir: 'packages/adapters/earth-questions/papers', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Each file names its paper and the version of the license. Words in square brackets replace an abbreviation, and a subject before a colon is ours',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://europepmc.org/Copyright',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'The authors of each article, who are named on its pages',
  stores: ['title', 'authors', 'doi', 'paper', 'published', 'subfield', 'topic', 'word', 'year'],
});

import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'life-reviews',
  name: 'Reviews of studies on animals, plants and conservation',
  homeUrl: 'https://europepmc.org/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The conclusions of finished reviews, copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/life-reviews/results', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Each page names and links its review',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://europepmc.org/Copyright',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'The authors of 139 reviews, each named on its page',
  stores: [
    'title',
    'authors',
    'doi',
    'effect',
    'finding',
    'published',
    'result',
    'review',
    'studies',
    'subfield',
    'topic',
    'word',
  ],
});

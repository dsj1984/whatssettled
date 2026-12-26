import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'computing-reviews',
  name: 'Reviews of studies on AI, robots and statistics',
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
  file: { dir: 'packages/adapters/computing-reviews/results', extensions: ['.json'] },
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
  attribution: 'The authors of 22 reviews, each named on its page',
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

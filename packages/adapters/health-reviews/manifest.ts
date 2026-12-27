import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'health-reviews',
  name: 'Reviews of what works in health',
  homeUrl: 'https://europepmc.org/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/health-reviews/results', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'One, by the World Health Organization, is under CC BY 3.0 IGO. Each page names and links its review',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://europepmc.org/Copyright',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'The authors of 249 reviews and guidelines, some of them Cochrane reviews, each named on its page',
  stores: [
    'authors',
    'certainty',
    'doi',
    'finding',
    'published',
    'result',
    'review',
    'subfield',
    'title',
    'topic',
    'word',
  ],
});

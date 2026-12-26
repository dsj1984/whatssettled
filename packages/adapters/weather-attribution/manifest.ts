import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'weather-attribution',
  name: 'World Weather Attribution',
  homeUrl: 'https://www.worldweatherattribution.org/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Finished studies, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/weather-attribution/answers', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'The site states no license. Facts only: the question is ours, with a few words of each study and a link',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.worldweatherattribution.org/faqs/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'World Weather Attribution',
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

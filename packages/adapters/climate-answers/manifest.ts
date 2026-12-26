import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'climate-answers',
  name: 'Skeptical Science',
  homeUrl: 'https://skepticalscience.com/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Answers to old claims, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/climate-answers/answers', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'No open license is stated. Facts only: the question is ours, with a few words of each answer and a link',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://skepticalscience.com/about.shtml',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'Skeptical Science',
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

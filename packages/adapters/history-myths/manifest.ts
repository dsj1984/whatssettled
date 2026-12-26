import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'history-myths',
  name: 'Wikipedia’s lists of common misconceptions',
  homeUrl: 'https://en.wikipedia.org/wiki/List_of_common_misconceptions',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['interpretive', 'empirical'],
  // Written or copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/history-myths/answers', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: what is listed, a short answer in our words and links. No text is copied',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'Wikipedia contributors, its lists of common misconceptions about history, about arts and culture and about words',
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

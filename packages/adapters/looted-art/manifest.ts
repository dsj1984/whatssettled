import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'looted-art',
  name: 'Wikipedia’s lists of looted and disputed art',
  homeUrl: 'https://en.wikipedia.org/wiki/List_of_claims_for_restitution_for_Nazi-looted_art',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['interpretive'],
  // Written or copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/looted-art/answers', extensions: ['.json'] },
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
    'Wikipedia contributors, its list of claims for restitution for Nazi-looted art and its articles on art repatriation',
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

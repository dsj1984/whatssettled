import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'spoliation-panel',
  name: 'UK Spoliation Advisory Panel',
  homeUrl: 'https://www.gov.uk/government/groups/spoliation-advisory-panel',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['interpretive'],
  // Written or copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/spoliation-panel/answers', extensions: ['.json'] },
  license: {
    spdx: 'OGL-UK-3.0',
    note: 'Open Government Licence. The questions and the short answers are ours',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'Spoliation Advisory Panel. Contains public sector information licensed under the Open Government Licence v3.0',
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

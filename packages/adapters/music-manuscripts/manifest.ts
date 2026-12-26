import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'music-manuscripts',
  name: 'RISM Catalog of Musical Sources',
  homeUrl: 'https://rism.info/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['interpretive'],
  // Written or copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/music-manuscripts/answers', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-3.0',
    note: 'The monthly export of the catalog, read once. The questions are ours',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://rism.digital/exports/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'Répertoire International des Sources Musicales (RISM)',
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

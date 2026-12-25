import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'rediscovered-species',
  name: 'The World’s Rediscovered Species',
  homeUrl: 'https://doi.org/10.1371/journal.pone.0022531',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Table S1 of a finished paper, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/rediscovered-species/lists', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'The license of the paper and its tables',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://journals.plos.org/plosone/s/licenses-and-copyright',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution:
    'Brett Scheffers and others, “The World’s Rediscovered Species: Back from the Brink?”',
  stores: [
    'title',
    'name',
    'kind',
    'last_seen',
    'found',
    'lost',
    'doi',
    'paper',
    'authors',
    'published',
    'year',
  ],
});

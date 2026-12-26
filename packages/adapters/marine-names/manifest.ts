import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'marine-names',
  name: 'Marine species in WoRMS and ITIS',
  homeUrl: 'https://www.gbif.org/dataset/2d59e5db-57ad-41ff-97d6-11f5fb264527',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once on 2026-12-26, from GBIF for the first list and from ITIS for the second.
  file: { dir: 'packages/adapters/marine-names/results', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'The names from ITIS are CC0',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.gbif.org/dataset/2d59e5db-57ad-41ff-97d6-11f5fb264527',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'WoRMS Editorial Board (2026), World Register of Marine Species, through GBIF; Integrated Taxonomic Information System (ITIS), doi.org/10.5066/F7KH0KBK',
  stores: [
    'title',
    'authority',
    'family',
    'key',
    'kind',
    'list',
    'name',
    'order',
    'says',
    'updated',
  ],
});

import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'marine-families',
  name: 'World Register of Marine Species, by family',
  homeUrl: 'https://www.gbif.org/dataset/2d59e5db-57ad-41ff-97d6-11f5fb264527',
  role: 'registry',
  kind: 'json-api',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 500,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  api: {
    baseUrl: 'https://api.gbif.org',
    path: '/v1/species/search',
    // `fetch` adds what each request is about.
    query: { datasetKey: '2d59e5db-57ad-41ff-97d6-11f5fb264527', habitat: 'MARINE' },
    paging: { style: 'none' },
  },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'The register does not let anyone pass on all of it. Counts and doubtful names only',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.gbif.org/dataset/2d59e5db-57ad-41ff-97d6-11f5fb264527',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'WoRMS Editorial Board (2026), World Register of Marine Species, through GBIF',
  stores: ['title', 'order', 'class', 'phylum', 'common', 'accepted', 'unclear', 'studied'],
});

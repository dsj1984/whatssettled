import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'cpic',
  name: 'CPIC',
  homeUrl: 'https://cpicpgx.org/genes-drugs/',
  role: 'registry',
  kind: 'json-api',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 5_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  api: {
    baseUrl: 'https://api.cpicpgx.org',
    path: '/v1/pair_view',
    query: { order: 'pairid' },
    paging: { style: 'none' },
  },
  license: {
    spdx: 'CC0-1.0',
    note: 'Only the pairs and their levels are read, and nothing about doses',
    checkedAt: '2027-01-02',
  },
  access: {
    termsUrl: 'https://github.com/cpicpgx/cpic-data/blob/main/LICENSE.md',
    robotsAllowed: true,
    checkedAt: '2027-01-02',
  },
  attribution: 'CPIC, Clinical Pharmacogenetics Implementation Consortium, cpicpgx.org',
  stores: ['title', 'drug', 'drug_id', 'gene', 'guideline', 'level', 'provisional'],
});

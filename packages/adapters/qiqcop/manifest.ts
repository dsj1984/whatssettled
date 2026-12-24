import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'qiqcop',
  name: 'QIQCOP Zoo',
  homeUrl: 'https://qiqc-op.com/',
  role: 'registry',
  kind: 'json-api',
  state: 'live',
  cadence: 'daily',
  minIntervalMs: 1000,
  staleAfterHours: 72,
  upstream: null,
  tiers: ['formal'],
  api: {
    baseUrl: 'https://qiqc-op.com',
    path: '/api/index.json',
    paging: { style: 'none' },
  },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Contributions to the catalog. Cited papers keep their own terms, and none are stored',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://qiqc-op.com/about/',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Contributors to the QIQCOP Zoo, CC BY 4.0',
  stores: ['title', 'status', 'statement', 'fields', 'created', 'updated'],
});

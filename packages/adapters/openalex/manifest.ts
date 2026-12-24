import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'openalex',
  name: 'OpenAlex',
  homeUrl: 'https://openalex.org/',
  role: 'reference',
  mode: 'lookup',
  kind: 'json-api',
  state: 'shadow',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 240,
  upstream: null,
  tiers: ['empirical'],
  api: { baseUrl: 'https://api.openalex.org', path: '/works', paging: { style: 'none' } },
  license: { spdx: 'CC0-1.0', note: null, checkedAt: '2026-12-24' },
  access: {
    termsUrl: 'https://api.openalex.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'OpenAlex, openalex.org',
  stores: ['subjects'],
});

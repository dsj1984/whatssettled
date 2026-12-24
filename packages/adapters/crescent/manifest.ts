import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'crescent',
  name: 'Crescent Claim Index',
  homeUrl: 'https://crescentmath.org/claim-index/',
  role: 'index',
  kind: 'json-api',
  state: 'live',
  cadence: 'every-run',
  minIntervalMs: 1000,
  staleAfterHours: 48,
  upstream: null,
  tiers: ['formal'],
  api: {
    baseUrl: 'https://crescentmath.org',
    path: '/api/v1/claim-index.json',
    paging: { style: 'none' },
  },
  license: { spdx: 'CC-BY-4.0', note: null, checkedAt: '2026-12-24' },
  access: {
    termsUrl: 'https://crescentmath.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Crescent Claim Index, crescentmath.org',
  stores: ['title', 'claimants', 'events', 'field', 'not_shown'],
});

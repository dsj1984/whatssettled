import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'palomar',
  name: 'Palomar Registry',
  homeUrl: 'https://palomar-registry.org',
  role: 'checker',
  kind: 'json-api',
  state: 'live',
  // A walk is about 165 requests, and it is the only way to see an entry that was withdrawn.
  cadence: 'daily',
  minIntervalMs: 1000,
  staleAfterHours: 48,
  upstream: null,
  tiers: ['formal'],
  api: {
    baseUrl: 'https://data.palomar-registry.org',
    path: '/api/v1/results',
    paging: { style: 'cursor', nextKey: 'next' },
  },
  license: { spdx: 'CC0-1.0', note: null, checkedAt: '2026-12-24' },
  access: {
    termsUrl: 'https://palomar-registry.org/about.html',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Palomar Registry',
  stores: [
    'title',
    'authors',
    'commit',
    'project_path',
    'published_at',
    'repository',
    'status',
    'theorem_names',
    'trust',
    'version',
  ],
});

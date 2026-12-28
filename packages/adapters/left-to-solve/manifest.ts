import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'left-to-solve',
  name: 'Left to Solve',
  homeUrl: 'https://lefttosolve.com',
  role: 'registry',
  kind: 'json-api',
  state: 'live',
  cadence: 'daily',
  // The site asks agents for one request every few seconds.
  minIntervalMs: 3000,
  staleAfterHours: 48,
  upstream: 'formal-conjectures',
  tiers: ['formal'],
  api: {
    baseUrl: 'https://lefttosolve.com',
    path: '/api/problems',
    paging: { style: 'offset', itemsKey: 'items', totalKey: 'total', pageSize: 200 },
  },
  license: {
    spdx: null,
    note: 'Descriptions belong to their authors and are not stored. Facts and links only',
    checkedAt: '2026-12-23',
  },
  access: {
    termsUrl: 'https://lefttosolve.com/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-23',
  },
  attribution: 'Left to Solve',
  stores: ['title', 'claimed', 'collection', 'kind', 'pending', 'prize', 'solved', 'subjects'],
});

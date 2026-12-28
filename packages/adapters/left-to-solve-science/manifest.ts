import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'left-to-solve-science',
  name: 'Left to Solve (sciences)',
  homeUrl: 'https://lefttosolve.com/physics',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'daily',
  // The site asks agents for one request every few seconds.
  minIntervalMs: 3000,
  staleAfterHours: 48,
  upstream: null,
  tiers: ['formal'],
  file: {
    urls: ['physics', 'biology', 'cs', 'chemistry'].map(
      (list) => `https://lefttosolve.com/api/${list}`,
    ),
  },
  license: {
    spdx: null,
    note: 'Descriptions belong to their authors and are not stored. Facts and links only',
    checkedAt: '2026-12-28',
  },
  access: {
    termsUrl: 'https://lefttosolve.com/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-28',
  },
  attribution: 'Left to Solve',
  stores: ['title', 'authors', 'check', 'references', 'results', 'status', 'subjects', 'year'],
});

import { defineManifest } from '@whatssettled/adapter-kit';

export const LISTS = {
  physics: 'https://lefttosolve.com/api/physics',
  biology: 'https://lefttosolve.com/api/biology',
  cs: 'https://lefttosolve.com/api/cs',
  chemistry: 'https://lefttosolve.com/api/chemistry',
  neurology: 'https://lefttosolve.com/api/problems?source=Neurology%20(Lean)&limit=200',
};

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
  file: { urls: Object.values(LISTS) },
  license: {
    spdx: null,
    note: 'Descriptions belong to their authors and are not stored. Statements in Lean are Apache-2.0, by the NOTICE of the repository. Otherwise facts and links only',
    checkedAt: '2026-12-28',
  },
  access: {
    termsUrl: 'https://lefttosolve.com/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-28',
  },
  attribution: 'Left to Solve',
  stores: [
    'title',
    'authors',
    'check',
    'lean',
    'references',
    'results',
    'status',
    'subjects',
    'year',
  ],
});

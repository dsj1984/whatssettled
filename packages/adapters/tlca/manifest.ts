import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'tlca',
  name: 'TLCA List of Open Problems',
  homeUrl: 'https://tlca.di.unito.it/opltlca/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  file: { url: 'https://tlca.di.unito.it/opltlca/opltlcase2.html' },
  license: {
    spdx: null,
    note: 'No license stated. The question, the mark for solved and links only',
    checkedAt: '2026-12-25',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-25' },
  attribution: 'The TLCA List of Open Problems in lambda calculus, University of Turin',
  stores: ['title', 'solved'],
});

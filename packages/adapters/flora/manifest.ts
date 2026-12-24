import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'flora',
  name: 'FORRT library of repeat studies',
  homeUrl: 'https://forrt.org/replication-hub/flora/',
  role: 'index',
  kind: 'file',
  state: 'live',
  cadence: 'daily',
  // The crawl delay that Zenodo asks for.
  minIntervalMs: 10_000,
  staleAfterHours: 72,
  upstream: null,
  pages: 'papers',
  tiers: ['empirical'],
  file: { url: 'https://zenodo.org/records/24461022' },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Quotes from the papers belong to their authors and are not stored',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://zenodo.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution:
    'FORRT Library of Reproduction and Replication Attempts (FLoRA), doi.org/10.5281/zenodo.24461022',
  stores: ['title', 'authors', 'doi', 'link', 'openalex', 'repeats', 'year'],
});

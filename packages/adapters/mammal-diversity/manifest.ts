import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'mammal-diversity',
  name: 'Mammal Diversity Database',
  homeUrl: 'https://www.mammaldiversity.org/',
  role: 'registry',
  kind: 'file',
  state: 'shadow',
  cadence: 'weekly',
  // The crawl delay that Zenodo asks for.
  minIntervalMs: 10_000,
  staleAfterHours: 240,
  upstream: null,
  tiers: ['empirical'],
  file: { url: 'https://zenodo.org/records/4139722' },
  license: { spdx: 'CC-BY-4.0', note: null, checkedAt: '2026-12-24' },
  access: {
    termsUrl: 'https://zenodo.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Mammal Diversity Database, doi.org/10.5281/zenodo.4139722',
  stores: [
    'title',
    'author',
    'cites',
    'countries',
    'family',
    'flagged',
    'name',
    'note',
    'order',
    'year',
  ],
});

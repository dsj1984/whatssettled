import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'pleiades',
  name: 'Pleiades',
  homeUrl: 'https://pleiades.stoa.org/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['interpretive'],
  file: {
    url: 'https://atlantides.org/downloads/pleiades/dumps/pleiades-places-latest.csv.gz',
  },
  license: {
    spdx: 'CC-BY-3.0',
    note: 'Creative Commons Attribution 3.0, as every place says',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://pleiades.stoa.org/credits',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'Pleiades, a gazetteer of ancient places, and its contributors',
  stores: ['title', 'description'],
});

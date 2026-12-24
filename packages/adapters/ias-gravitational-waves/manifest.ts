import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'ias-gravitational-waves',
  name: 'Institute for Advanced Study search',
  homeUrl: 'https://gwosc.org/IAS-O3a/',
  role: 'registry',
  kind: 'file',
  state: 'shadow',
  cadence: 'monthly',
  minIntervalMs: 2000,
  staleAfterHours: 24 * 70,
  upstream: null,
  tiers: ['empirical'],
  file: { url: 'https://gwosc.org/eventapi/json/' },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Names of events, the lists they are on and the odds that they are real',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://gwosc.org/acknowledgement/',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'IAS-O3a catalog, doi.org/10.5281/zenodo.15061562, through gwosc.org',
  stores: ['title', 'list', 'lists', 'probability'],
});

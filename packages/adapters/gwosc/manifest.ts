import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'gwosc',
  name: 'LIGO, Virgo and KAGRA',
  homeUrl: 'https://gwosc.org',
  role: 'registry',
  kind: 'file',
  state: 'shadow',
  cadence: 'weekly',
  minIntervalMs: 2000,
  staleAfterHours: 240,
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
  attribution:
    'Gravitational Wave Open Science Center (gwosc.org), a service of the LIGO Scientific Collaboration, the Virgo Collaboration and KAGRA',
  stores: ['title', 'list', 'lists', 'probability'],
});

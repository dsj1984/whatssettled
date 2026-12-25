import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'ics-chart',
  name: 'International Commission on Stratigraphy',
  homeUrl: 'https://stratigraphy.org/chart',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  file: {
    urls: [
      'https://raw.githubusercontent.com/i-c-stratigraphy/chart/main/chart.ttl',
      'https://stratigraphy.org/gssps/',
    ],
  },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'The chart says so itself',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://stratigraphy.org/chart',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution:
    'ICS International Chronostratigraphic Chart, International Commission on Stratigraphy',
  stores: ['title', 'rank', 'starts', 'is_ratified', 'status', 'place'],
});

import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'periodo',
  name: 'PeriodO',
  homeUrl: 'https://perio.do/en/',
  // It collects what scholars wrote, and has no view of its own.
  role: 'index',
  kind: 'file',
  state: 'shadow',
  cadence: 'weekly',
  minIntervalMs: 0,
  staleAfterHours: 480,
  upstream: null,
  tiers: ['interpretive'],
  file: { url: 'https://data.perio.do/d.json' },
  license: {
    spdx: 'CC0-1.0',
    note: 'Its data is in the public domain, as its home page says',
    checkedAt: '2026-12-24',
  },
  access: { termsUrl: 'https://perio.do/en/', robotsAllowed: true, checkedAt: '2026-12-24' },
  attribution: 'PeriodO and the authors of each definition',
  stores: ['title', 'places', 'area', 'by', 'year', 'work', 'span'],
});

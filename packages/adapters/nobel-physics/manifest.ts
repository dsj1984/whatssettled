import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'nobel-physics',
  name: 'Nobel Prize in Physics',
  homeUrl: 'https://www.nobelprize.org/prizes/physics/',
  role: 'prize_body',
  kind: 'json-api',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 3000,
  staleAfterHours: 24 * 70,
  upstream: null,
  tiers: ['empirical'],
  api: {
    baseUrl: 'https://api.nobelprize.org',
    path: '/2.1/nobelPrizes',
    query: { nobelPrizeCategory: 'phy', limit: '1000' },
    paging: { style: 'none' },
  },
  license: { spdx: 'CC0-1.0', note: null, checkedAt: '2026-12-24' },
  access: {
    termsUrl:
      'https://www.nobelprize.org/about/terms-of-use-for-api-nobelprize-org-and-data-nobelprize-org/',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Nobel Prize Outreach, nobelprize.org',
  stores: ['title', 'laureates', 'motivation', 'on', 'year'],
});

import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'chronontology',
  name: 'ChronOntology',
  homeUrl: 'https://chronontology.dainst.org/',
  role: 'reference',
  kind: 'json-api',
  state: 'shadow',
  cadence: 'monthly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 45,
  upstream: null,
  tiers: ['interpretive'],
  api: {
    baseUrl: 'https://chronontology.dainst.org',
    path: '/data/period',
    // It also holds copies of PeriodO and of the Getty's list, which are not its own word.
    query: { q: 'resource.provenance:Chronontology' },
    paging: {
      style: 'offset',
      itemsKey: 'results',
      totalKey: 'total',
      limitParam: 'size',
      offsetParam: 'from',
      pageSize: 10,
    },
  },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Stated on every page. Names, places and dates only, not its descriptions',
    checkedAt: '2026-12-24',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-24' },
  attribution: 'ChronOntology, German Archaeological Institute (DAI)',
  stores: ['title', 'places', 'span'],
});

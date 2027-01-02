import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'ices-fish-stocks',
  name: 'International Council for the Exploration of the Sea',
  homeUrl: 'https://standardgraphs.ices.dk/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 2_000,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  file: { url: 'https://sg.ices.dk/StandardGraphsWebServices.asmx' },
  license: { spdx: 'CC-BY-4.0', note: 'All public data of ICES', checkedAt: '2027-01-02' },
  access: {
    termsUrl: 'https://www.ices.dk/data/guidelines-and-policy/Pages/ICES-data-policy.aspx',
    robotsAllowed: true,
    checkedAt: '2027-01-02',
  },
  attribution: 'ICES Stock Assessment Graphs database, CC BY 4.0',
  stores: ['title', 'area', 'assessed', 'sizes', 'species', 'stock'],
});

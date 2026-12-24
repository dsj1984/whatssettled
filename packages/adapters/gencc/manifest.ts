import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'gencc',
  name: 'Gene Curation Coalition',
  homeUrl: 'https://thegencc.org/',
  role: 'index',
  kind: 'file',
  state: 'shadow',
  cadence: 'weekly',
  // The crawl delay in its robots.txt.
  minIntervalMs: 10_000,
  staleAfterHours: 240,
  upstream: null,
  tiers: ['empirical'],
  file: { url: 'https://thegencc.org/download/action/submissions-export-csv?format=new' },
  license: {
    spdx: 'CC0-1.0',
    note: 'It asks for credit to GenCC and the groups',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://thegencc.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'The Gene Curation Coalition (GenCC) and its member groups, thegencc.org',
  stores: [
    'title',
    'date',
    'disease',
    'disease_id',
    'gene',
    'gene_id',
    'group',
    'inheritance',
    'inheritance_id',
    'opens',
    'verdict',
  ],
});

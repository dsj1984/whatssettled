import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'cod',
  name: 'Crystallography Open Database',
  homeUrl: 'https://www.crystallography.net/cod/',
  role: 'registry',
  kind: 'json-api',
  state: 'shadow',
  cadence: 'weekly',
  // The crawl delay in its robots.txt.
  minIntervalMs: 5000,
  staleAfterHours: 240,
  upstream: null,
  tiers: ['empirical'],
  // Only entries marked as withdrawn are read. The other half a million have no check on record.
  api: {
    baseUrl: 'https://www.crystallography.net',
    path: '/cod/optimade/v1/structures',
    query: {
      filter: '_cod_status="retracted"',
      page_limit: '100',
      response_fields:
        '_cod_status,_cod_doi,_cod_title,_cod_year,_cod_authors,_cod_journal,chemical_formula_descriptive,elements',
    },
    paging: { style: 'none' },
  },
  license: { spdx: 'CC0-1.0', note: null, checkedAt: '2026-12-24' },
  access: {
    termsUrl: 'https://www.crystallography.net/cod/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Crystallography Open Database, crystallography.net/cod',
  stores: ['title', 'authors', 'elements', 'entry', 'formula', 'journal', 'status', 'year'],
});

import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'crossref',
  name: 'Crossref with Retraction Watch',
  homeUrl: 'https://www.crossref.org/documentation/retrieve-metadata/retraction-watch/',
  role: 'index',
  mode: 'lookup',
  kind: 'json-api',
  state: 'shadow',
  cadence: 'weekly',
  // One request at a time and one a second is the limit for lists.
  minIntervalMs: 1500,
  staleAfterHours: 240,
  upstream: null,
  tiers: ['empirical'],
  api: { baseUrl: 'https://api.crossref.org', path: '/works', paging: { style: 'none' } },
  license: {
    spdx: null,
    note: 'Crossref puts no restriction on the reuse of its metadata. Abstracts are not read',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl:
      'https://www.crossref.org/documentation/retrieve-metadata/rest-api/rest-api-metadata-license-information/',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Crossref and Retraction Watch',
  stores: ['title', 'notices', 'publisher'],
});

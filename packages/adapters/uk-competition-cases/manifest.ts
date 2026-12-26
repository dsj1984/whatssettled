import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'uk-competition-cases',
  name: 'UK Competition and Markets Authority',
  homeUrl: 'https://www.gov.uk/cma-cases',
  role: 'registry',
  kind: 'json-api',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 5_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  api: {
    baseUrl: 'https://www.gov.uk',
    path: '/api/search.json',
    query: {
      filter_format: 'cma_case',
      order: 'public_timestamp',
      fields:
        'title,link,case_type,case_state,outcome_type,market_sector,opened_date,closed_date,description',
    },
    paging: {
      style: 'offset',
      itemsKey: 'results',
      totalKey: 'total',
      limitParam: 'count',
      offsetParam: 'start',
      pageSize: 1000,
    },
  },
  license: {
    spdx: 'OGL-UK-3.0',
    note: 'Contains public sector information licensed under the Open Government Licence v3.0. Only the facts of a case are read, and no evidence of others',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'Competition and Markets Authority. Contains public sector information licensed under the Open Government Licence v3.0',
  stores: ['title', 'about', 'case', 'closed', 'kind', 'opened', 'outcome', 'sector'],
});

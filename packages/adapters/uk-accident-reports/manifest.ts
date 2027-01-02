import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'uk-accident-reports',
  name: 'UK accident investigation branches',
  homeUrl: 'https://www.gov.uk/aaib-reports',
  role: 'registry',
  kind: 'json-api',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 5_000,
  timeoutMs: 120_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  // `fetch` asks for the reports of each branch in turn.
  api: { baseUrl: 'https://www.gov.uk', path: '/api/search.json', paging: { style: 'none' } },
  license: {
    spdx: 'OGL-UK-3.0',
    note: 'One sentence of each summary is kept, the one that gives the cause',
    checkedAt: '2027-01-02',
  },
  access: {
    termsUrl: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
    robotsAllowed: true,
    checkedAt: '2027-01-02',
  },
  attribution:
    'Air, Marine and Rail Accident Investigation Branches. Contains public sector information licensed under the Open Government Licence v3.0',
  stores: ['title', 'branch', 'cause', 'certainty', 'happened', 'published', 'report', 'topic'],
});

import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'uk-research-questions',
  name: 'UK public bodies',
  homeUrl: 'https://ari.org.uk',
  role: 'reference',
  kind: 'json-api',
  state: 'live',
  cadence: 'weekly',
  // Its robots.txt asks for ten seconds.
  minIntervalMs: 10_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical', 'computational'],
  api: {
    baseUrl: 'https://ari.org.uk',
    path: '/api/questions',
    paging: { style: 'page', nextAt: ['meta', 'pagination', 'links', 'next'] },
  },
  license: {
    spdx: 'OGL-UK-3.0',
    note: 'Contains public sector information licensed under the Open Government Licence v3.0',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://help.overton.io/article/the-ari-org-uk-dataset/',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution:
    'Areas of Research Interest of UK public bodies, collected by Overton. Contains public sector information licensed under the Open Government Licence v3.0',
  stores: ['title', 'department', 'published', 'subfield'],
});

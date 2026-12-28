import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'arxiv-problems',
  name: 'arXiv',
  homeUrl: 'https://arxiv.org',
  role: 'reference',
  kind: 'json-api',
  // It asks about the papers that Left to Solve lists, and about no others.
  mode: 'lookup',
  state: 'live',
  cadence: 'weekly',
  // DataCite allows 500 requests in five minutes, and this takes about 34.
  minIntervalMs: 2000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  // arXiv's own interface for single papers is closed to robots. arXiv sends title, authors and
  // abstract of every paper to DataCite, which registers its DOI and gives them to anyone.
  api: { baseUrl: 'https://api.datacite.org', path: '/dois', paging: { style: 'none' } },
  license: {
    spdx: 'CC0-1.0',
    note: 'Covers titles, authors and abstracts. Each paper has a license of its own, and we link to it',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://support.datacite.org/docs/datacite-data-file-use-policy',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'arXiv, through DataCite',
  stores: ['title', 'authors', 'posted', 'area', 'says', 'abstract'],
});

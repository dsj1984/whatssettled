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
  // arXiv asks for one request at a time and three seconds between them.
  minIntervalMs: 3000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  // The answer is an Atom feed. `fetch` in index.ts asks for the papers by their numbers.
  api: { baseUrl: 'https://export.arxiv.org', path: '/api/query', paging: { style: 'none' } },
  license: {
    spdx: 'CC0-1.0',
    note: 'Covers titles, authors and abstracts. Each paper has a license of its own, and we link to it',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://info.arxiv.org/help/api/tou.html',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'arXiv',
  stores: ['title', 'authors', 'posted', 'area', 'says'],
});

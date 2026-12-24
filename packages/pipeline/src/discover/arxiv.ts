import { defineManifest } from '@whatssettled/adapter-kit';

/**
 * Every new or changed mathematics paper on arXiv, by title and abstract. arXiv
 * offers this interface for harvesting, and gives its descriptions away under CC0.
 */
export const arxiv = defineManifest({
  id: 'arxiv',
  name: 'arXiv',
  homeUrl: 'https://arxiv.org',
  role: 'index',
  kind: 'feed',
  feed: {
    protocol: 'oai-pmh',
    url: 'https://oaipmh.arxiv.org/oai',
    metadataPrefix: 'arXiv',
    set: 'math',
  },
  mode: 'lookup',
  state: 'live',
  cadence: 'every-run',
  // arXiv asks for one request at a time and three seconds between them.
  minIntervalMs: 3000,
  // It announces nothing from Friday to Sunday, and skips holidays.
  staleAfterHours: 120,
  upstream: null,
  tiers: ['formal'],
  license: {
    spdx: 'CC0-1.0',
    note: 'Covers the descriptions. Each paper has a license of its own, and we link to it',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://info.arxiv.org/help/oa/index.html',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'arXiv',
  stores: ['title', 'authors', 'version_date', 'withdrawn', 'quote'],
});

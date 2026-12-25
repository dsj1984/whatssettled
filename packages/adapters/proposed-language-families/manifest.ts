import { defineManifest } from '@whatssettled/adapter-kit';

export const LIST = 'https://en.wikipedia.org/wiki/List_of_proposed_language_families';

export const manifest = defineManifest({
  id: 'proposed-language-families',
  name: 'Wikipedia’s list of proposed language families',
  homeUrl: LIST,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  file: { url: LIST },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: names, and whether each is listed as rejected. No text is copied',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'Wikipedia contributors, “List of proposed language families”',
  stores: ['title', 'rejected'],
});

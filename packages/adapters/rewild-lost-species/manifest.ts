import { defineManifest } from '@whatssettled/adapter-kit';

const PAGES = 'https://www.rewild.org/lost-species';
export const WANTED_URL = `${PAGES}/most-wanted`;
export const FOUND_URL = `${PAGES}/found`;

export const manifest = defineManifest({
  id: 'rewild-lost-species',
  name: 'Re:wild’s Most Wanted Lost Species',
  homeUrl: PAGES,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 5000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  file: { urls: [WANTED_URL, FOUND_URL] },
  license: {
    spdx: null,
    note: 'Facts only: names, when each was last seen and how long it was lost. No text is copied',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://www.rewild.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'Re:wild, the Search for Lost Species',
  stores: ['title', 'species', 'last_seen', 'years_lost', 'status'],
});

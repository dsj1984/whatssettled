import { defineManifest } from '@whatssettled/adapter-kit';

export const ARTICLES = 'https://en.wikipedia.org/wiki/';

export const manifest = defineManifest({
  id: 'anonymous-masters',
  name: 'Wikipedia’s list of anonymous masters',
  homeUrl: `${ARTICLES}List_of_anonymous_masters`,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  // Wikipedia refuses a reader that asks for several long pages in a row.
  minIntervalMs: 10_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['interpretive'],
  file: { url: `${ARTICLES}List_of_anonymous_masters` },
  license: {
    spdx: 'CC-BY-SA-4.0',
    note: 'Facts only: the names and links. No text is copied',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://en.wikipedia.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'Wikipedia contributors, its list of anonymous masters',
  stores: ['title'],
});

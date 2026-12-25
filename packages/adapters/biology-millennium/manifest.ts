import { defineManifest } from '@whatssettled/adapter-kit';

export const PAGE = 'https://millenniumproblems.bio/';

export const manifest = defineManifest({
  id: 'biology-millennium',
  name: 'The Millennium Problems for Biology',
  homeUrl: PAGE,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 5000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  file: { url: PAGE },
  license: {
    spdx: null,
    note: 'All rights reserved. Facts only: which problems are listed, and a link. No text is copied',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: `${PAGE}robots.txt`,
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'The Millennium Problems for Biology, by Sam Rodriques and Michaela Hinks',
  stores: ['title'],
});

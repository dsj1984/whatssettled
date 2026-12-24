import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'reprodb',
  name: 'ReproDB',
  homeUrl: 'https://reprodb.github.io/',
  role: 'index',
  kind: 'file',
  // A new source publishes nothing until it is promoted. See SPEC 4.2.
  state: 'shadow',
  cadence: 'daily',
  minIntervalMs: 3000,
  staleAfterHours: 72,
  upstream: null,
  tiers: ['computational'],
  file: { url: 'https://reprodb.github.io/assets/data/artifacts.json' },
  license: {
    spdx: 'Apache-2.0',
    note: 'Names of authors come from DBLP, which is CC0',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://reprodb.github.io/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'ReproDB, reprodb.github.io',
  stores: ['authors', 'badges', 'category', 'conference', 'doi', 'link', 'title', 'year'],
});

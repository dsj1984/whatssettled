import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'clay',
  name: 'Clay Mathematics Institute',
  homeUrl: 'https://www.claymath.org/millennium-problems/',
  role: 'prize_body',
  kind: 'file',
  state: 'live',
  cadence: 'daily',
  minIntervalMs: 0,
  staleAfterHours: 72,
  upstream: null,
  tiers: ['formal'],
  file: { url: 'https://www.claymath.org/millennium-problems/' },
  license: {
    spdx: null,
    note: 'No license stated. Problem names, the heading each is listed under and links only',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://www.claymath.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Clay Mathematics Institute',
  stores: ['title', 'section'],
});

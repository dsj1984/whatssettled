import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'busy-beaver',
  name: 'bbchallenge',
  homeUrl: 'https://bbchallenge.org/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  file: { url: 'https://wiki.bbchallenge.org/wiki/Holdouts_lists' },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'The wiki is under Creative Commons Attribution',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://wiki.bbchallenge.org/wiki/Main_Page',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'bbchallenge and the contributors to BusyBeaverWiki',
  stores: ['title', 'states', 'symbols', 'holdouts'],
});

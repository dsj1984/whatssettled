import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'bible-places',
  name: 'OpenBible.info Bible Geocoding Data',
  homeUrl: 'https://www.openbible.info/geo/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 1000,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['interpretive'],
  file: {
    url: 'https://raw.githubusercontent.com/openbibleinfo/Bible-Geocoding-Data/main/data/ancient.jsonl',
  },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Creative Commons Attribution 4.0, as the readme says',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://github.com/openbibleinfo/Bible-Geocoding-Data',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'OpenBible.info, Bible Geocoding Data',
  stores: ['title', 'confident', 'name', 'proposals', 'slug', 'verses'],
});

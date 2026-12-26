import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'bird-lists',
  name: 'IOC comparison of world bird lists',
  homeUrl: 'https://www.worldbirdnames.org/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once, version 15.2. A new version is a new copy.
  file: { dir: 'packages/adapters/bird-lists/results', extensions: ['.json'] },
  license: { spdx: 'CC-BY-3.0', note: null, checkedAt: '2026-12-26' },
  access: {
    termsUrl: 'https://www.worldbirdnames.org/new/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'Gill F, D Donsker, and P Rasmussen (Eds), IOC World Bird List, version 15.2, comparison with AviList, Clements and BirdLife',
  stores: [
    'title',
    'authority',
    'english',
    'family',
    'key',
    'list',
    'lists',
    'name',
    'note',
    'order',
  ],
});

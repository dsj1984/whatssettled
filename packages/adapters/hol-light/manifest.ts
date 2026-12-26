import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'hol-light',
  name: 'HOL Light',
  homeUrl: 'https://hol-light.github.io/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  // Copied once from the library as it was on 2026-12-26. A checked proof stays one.
  file: { dir: 'packages/adapters/hol-light/theorems', extensions: ['.json'] },
  license: { spdx: 'BSD-2-Clause', note: null, checkedAt: '2026-12-26' },
  access: {
    termsUrl: 'https://github.com/jrh13/hol-light/blob/master/LICENSE',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'John Harrison and the contributors to HOL Light',
  stores: ['title', 'page', 'subject', 'statement', 'item', 'file'],
});

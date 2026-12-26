import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'metamath',
  name: 'Metamath Proof Explorer',
  homeUrl: 'https://us.metamath.org/mpeuni/mmset.html',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  // Copied once from set.mm as it was on 2026-12-26. A checked proof stays one.
  file: { dir: 'packages/adapters/metamath/theorems', extensions: ['.json'] },
  license: {
    spdx: 'CC0-1.0',
    note: null,
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://github.com/metamath/set.mm/blob/develop/LICENSE',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'The contributors to set.mm, the Metamath database',
  stores: ['title', 'page', 'subject', 'statement', 'item', 'file'],
});

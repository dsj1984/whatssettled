import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'math-comp',
  name: 'Mathematical Components',
  homeUrl: 'https://math-comp.github.io/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  // Copied once from the library as it was on 2026-12-27. A checked proof stays one.
  file: { dir: 'packages/adapters/math-comp/theorems', extensions: ['.json'] },
  license: { spdx: 'CECILL-B', note: 'We store names and links only', checkedAt: '2026-12-27' },
  access: {
    termsUrl: 'https://github.com/math-comp/math-comp/blob/master/LICENCE',
    robotsAllowed: true,
    checkedAt: '2026-12-27',
  },
  attribution: 'The Mathematical Components team',
  stores: ['title', 'page', 'subject', 'statement', 'item', 'file'],
});

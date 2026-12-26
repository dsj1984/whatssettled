import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'mathlib-topics',
  name: 'Mathlib, the Lean library',
  homeUrl: 'https://github.com/leanprover-community/mathlib4',
  role: 'registry',
  kind: 'git',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  git: {
    url: 'https://github.com/leanprover-community/mathlib4',
    include: ['/Mathlib/**/*.lean'],
    // Read once. The library changes every hour, and a checked proof stays one.
    commit: '016701f3cd3544b590fe4da81f0fae328d1381e3',
  },
  license: {
    spdx: 'Apache-2.0',
    note: 'Names, links and the first sentences of its descriptions',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://github.com/leanprover-community/mathlib4/blob/master/LICENSE',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'The mathlib community',
  stores: ['title', 'folder', 'subject', 'about', 'results'],
});

import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'mathlib',
  name: 'Mathlib',
  homeUrl: 'https://leanprover-community.github.io/mathlib4_docs/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  // Copied once from Mathlib as it was on 2026-12-26. A checked proof stays one.
  file: { dir: 'packages/adapters/mathlib/theorems', extensions: ['.json'] },
  license: {
    spdx: 'Apache-2.0',
    note: 'Names of theorems and links to their proofs. The sentences are ours',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://github.com/leanprover-community/mathlib4/blob/master/LICENSE',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'The mathlib community',
  stores: ['title', 'page', 'subject', 'statement', 'item', 'file'],
});

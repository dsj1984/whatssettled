import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'isabelle-afp',
  name: 'Archive of Formal Proofs',
  homeUrl: 'https://www.isa-afp.org/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  // Copied once from the release of 2026-12-24. A checked proof stays one.
  file: { dir: 'packages/adapters/isabelle-afp/theorems', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'BSD or LGPL, by entry. Titles and links only. The sentences are ours',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.isa-afp.org/about/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'The authors of the Archive of Formal Proofs, each named on the page of the entry',
  stores: ['title', 'page', 'subject', 'statement', 'item', 'file'],
});

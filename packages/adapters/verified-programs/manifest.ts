import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'verified-programs',
  name: 'Programs proved correct',
  homeUrl: 'https://www.isa-afp.org/topics/computer-science/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['formal'],
  // Copied once on 2026-12-26. A checked proof stays one.
  file: { dir: 'packages/adapters/verified-programs/programs', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'BSD or LGPL, by entry, and CC BY-SA 4.0 for the seL4 pages. Names, dates and links only. The sentences are ours',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.isa-afp.org/about/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'The authors of the Archive of Formal Proofs, and the seL4 project',
  stores: ['title', 'shown', 'topic', 'item', 'on', 'status', 'word', 'note'],
});

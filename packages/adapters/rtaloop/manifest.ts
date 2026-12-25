import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'rtaloop',
  name: 'RTA List of Open Problems',
  homeUrl: 'https://www.cs.tau.ac.il/~nachum/rtaloop/',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['formal'],
  file: { url: 'https://www.cs.tau.ac.il/~nachum/rtaloop/problems/summary.html' },
  license: {
    spdx: null,
    note: 'No license stated. The question, the mark for solved and links only',
    checkedAt: '2026-12-25',
  },
  // The site has no robots.txt.
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-25' },
  attribution: 'The RTA List of Open Problems in rewriting, by Dershowitz and Treinen',
  stores: ['title', 'solved'],
});

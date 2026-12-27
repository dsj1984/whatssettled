import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'fred',
  name: 'FORRT replication database',
  homeUrl: 'https://forrt.org/replication-hub/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'daily',
  minIntervalMs: 10_000,
  staleAfterHours: 72,
  // The same people keep both, and most results are in both. They are one voice.
  upstream: 'flora',
  tiers: ['empirical'],
  file: { url: 'https://zenodo.org/records/24461606' },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Only the descriptions of findings are stored',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://zenodo.org/robots.txt',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'FORRT Replication Database (FReD), doi.org/10.5281/zenodo.24461606',
  stores: ['title', 'descriptions', 'more'],
});

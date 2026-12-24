import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'crypto-status',
  name: 'crypto-status',
  homeUrl: 'https://github.com/quacktheplanet/crypto-status',
  // It reports what official documents say, and has no verdict of its own.
  role: 'index',
  kind: 'git',
  state: 'shadow',
  cadence: 'daily',
  minIntervalMs: 0,
  staleAfterHours: 72,
  upstream: null,
  tiers: ['security'],
  git: {
    url: 'https://github.com/quacktheplanet/crypto-status.git',
    include: ['/feed/crypto-status.json'],
    context: [],
  },
  license: {
    spdx: 'CC0-1.0',
    note: 'The data is CC0. Its code is MIT and is not used',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://github.com/quacktheplanet/crypto-status/blob/main/LICENSE',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'crypto-status contributors',
  stores: ['title', 'algorithm', 'aliases', 'use', 'publisher', 'positions', 'quantum_vulnerable'],
});

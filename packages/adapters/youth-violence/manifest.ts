import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'youth-violence',
  name: 'Youth Endowment Fund Toolkit',
  homeUrl: 'https://youthendowmentfund.org.uk/toolkit/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 1000,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  file: { url: 'https://youthendowmentfund.org.uk/toolkit/' },
  license: {
    spdx: null,
    note: 'No license stated. We keep facts and links only',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://youthendowmentfund.org.uk/toolkit/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'Youth Endowment Fund Toolkit',
  stores: ['title', 'approach', 'aim', 'effect', 'quality'],
});

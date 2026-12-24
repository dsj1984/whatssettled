import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'ngcc-dev',
  name: 'ngcc.dev',
  homeUrl: 'https://ngcc.dev/',
  role: 'checker',
  kind: 'file',
  state: 'shadow',
  cadence: 'daily',
  minIntervalMs: 3000,
  staleAfterHours: 72,
  upstream: null,
  tiers: ['security'],
  file: { url: 'https://ngcc.dev/reports/index.html' },
  license: {
    spdx: null,
    note: 'No license stated. Names, finding numbers, severities, dates and links only. No text of a finding',
    checkedAt: '2026-12-24',
  },
  access: { termsUrl: null, robotsAllowed: true, checkedAt: '2026-12-24' },
  attribution: 'ngcc.dev, maintained by Markku-Juhani O. Saarinen',
  stores: ['title', 'candidate', 'primitive', 'family', 'findings'],
});

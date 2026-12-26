import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'ipbes',
  name: 'IPBES',
  homeUrl: 'https://www.ipbes.net/global-assessment',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/ipbes/results', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: null,
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://zenodo.org/records/3553579',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'IPBES (2019), summary for policymakers of the global assessment report on biodiversity and ecosystem services',
  stores: ['finding', 'grade', 'published', 'report', 'subfield', 'title', 'topic', 'url'],
});

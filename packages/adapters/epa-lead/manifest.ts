import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'epa-lead',
  name: 'EPA assessment of lead',
  homeUrl: 'https://www.epa.gov/isa/integrated-science-assessment-isa-lead',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/epa-lead/results', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.epa.gov/web-policies-and-procedures',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'U.S. Environmental Protection Agency, Integrated Science Assessment for Lead (2024)',
  stores: ['finding', 'grade', 'published', 'report', 'subfield', 'title', 'topic', 'url'],
});

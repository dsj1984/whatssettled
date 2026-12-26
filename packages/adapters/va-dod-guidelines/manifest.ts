import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'va-dod-guidelines',
  name: 'US guidelines for veterans and the military',
  homeUrl: 'https://www.healthquality.va.gov/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/va-dod-guidelines/results', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://digital.va.gov/web-governance/standards-and-policies/web-policies/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'Department of Veterans Affairs and Department of Defense, Clinical Practice Guidelines',
  stores: ['guideline', 'published', 'strength', 'subfield', 'text', 'title'],
});

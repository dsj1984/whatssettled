import { defineManifest } from '@whatssettled/adapter-kit';

export const MEDICINES_URL =
  'https://www.ema.europa.eu/en/documents/report/medicines-output-medicines_json-report_en.json';

export const manifest = defineManifest({
  id: 'ema-decisions',
  name: 'European Medicines Agency',
  homeUrl: 'https://www.ema.europa.eu/en/medicines',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 5_000,
  staleAfterHours: 240,
  upstream: null,
  tiers: ['empirical'],
  file: { url: MEDICINES_URL },
  license: {
    spdx: null,
    note: 'Reuse is allowed when the agency is named as the source',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.ema.europa.eu/en/about-us/about-website/legal-notice',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'European Medicines Agency, list of medicines',
  stores: [
    'title',
    'approved_later',
    'area',
    'company',
    'decided_on',
    'decision',
    'group',
    'name',
    'status',
    'use',
    'year',
  ],
});

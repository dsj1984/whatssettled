import { defineManifest } from '@whatssettled/adapter-kit';

export const REPORT =
  'https://www.cancer.gov/about-nci/organization/cssi/resources/evaluation-reports/nci-pq-final-report-2020-for-web-508.pdf';

export const manifest = defineManifest({
  id: 'cancer-questions',
  name: 'Provocative Questions of the National Cancer Institute',
  homeUrl: REPORT,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The program has ended, and its last report lists every question. Copied once.
  file: { dir: 'packages/adapters/cancer-questions/questions', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'A work of the United States government, in the public domain',
    checkedAt: '2027-01-01',
  },
  access: {
    termsUrl: 'https://www.cancer.gov/policies/copyright-reuse',
    robotsAllowed: true,
    checkedAt: '2027-01-01',
  },
  attribution: 'National Cancer Institute',
  stores: ['title', 'subfield'],
});

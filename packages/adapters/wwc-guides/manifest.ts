import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'wwc-guides',
  name: 'What Works Clearinghouse practice guides',
  homeUrl: 'https://ies.ed.gov/ncee/wwc/PracticeGuides',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 2000,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  file: { url: 'https://ies.ed.gov/ncee/wwc/PracticeGuides' },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://ies.ed.gov/ncee/wwc/PermissionsAndDisclaimers',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution:
    'U.S. Department of Education, Institute of Education Sciences, What Works Clearinghouse',
  stores: ['title', 'advice', 'evidence', 'guide', 'released'],
});

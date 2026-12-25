import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'wwc-programs',
  name: 'What Works Clearinghouse program reviews',
  homeUrl: 'https://ies.ed.gov/ncee/wwc/FWW',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The ratings in the download of December 2026, copied once.
  file: { dir: 'packages/adapters/wwc-programs/results', extensions: ['.json'] },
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
    'U.S. Department of Education, Institute of Education Sciences, What Works Clearinghouse, December 2026',
  stores: ['title', 'outcome', 'program', 'rating', 'review', 'students', 'studies'],
});

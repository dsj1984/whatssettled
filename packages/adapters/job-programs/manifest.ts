import { defineManifest, RATING_FIELDS } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'job-programs',
  name: 'Pathways to Work Evidence Clearinghouse',
  homeUrl: 'https://pathwaystowork.acf.gov',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The ratings in the download of October 2026, copied once.
  file: { dir: 'packages/adapters/job-programs/results', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.acf.gov/disclaimers',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'U.S. Department of Health and Human Services, Administration for Children and Families, Pathways to Work Evidence Clearinghouse, October 2026',
  stores: RATING_FIELDS,
});

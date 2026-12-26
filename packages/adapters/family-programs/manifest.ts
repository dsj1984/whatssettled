import { defineManifest, RATING_FIELDS } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'family-programs',
  name: 'Title IV-E Prevention Services Clearinghouse',
  homeUrl: 'https://preventionservices.acf.hhs.gov',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The ratings of December 2026, copied once.
  file: { dir: 'packages/adapters/family-programs/results', extensions: ['.json'] },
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
    'U.S. Department of Health and Human Services, Administration for Children and Families, Title IV-E Prevention Services Clearinghouse, December 2026',
  stores: RATING_FIELDS,
});

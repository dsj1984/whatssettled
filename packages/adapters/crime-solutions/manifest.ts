import { defineManifest, RATING_FIELDS } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'crime-solutions',
  name: 'CrimeSolutions',
  homeUrl: 'https://crimesolutions.ojp.gov',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The ratings of December 2026, copied once. The site says that it is no longer updated.
  file: { dir: 'packages/adapters/crime-solutions/results', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.justice.gov/legalpolicies',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'U.S. Department of Justice, National Institute of Justice, CrimeSolutions, December 2026',
  stores: RATING_FIELDS,
});

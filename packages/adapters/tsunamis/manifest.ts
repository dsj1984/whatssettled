import { defineManifest } from '@whatssettled/adapter-kit';

export const TSUNAMIS = 'https://doi.org/10.7289/V5PN93H7';

export const manifest = defineManifest({
  id: 'tsunamis',
  name: 'Global Historical Tsunami Database (NOAA)',
  homeUrl: TSUNAMIS,
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once, on 2026-12-25. The past rarely changes, and a full read takes 16 minutes,
  // because the site asks robots to wait a minute between pages.
  file: { dir: 'packages/adapters/tsunamis/lists', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Work of the United States government, with unrestricted access',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl:
      'https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ngdc.mgg.hazards:G02151',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution:
    'National Geophysical Data Center / World Data Service: NCEI/WDS Global Historical Tsunami Database',
  stores: ['title', 'validity', 'cause', 'country', 'year', 'month', 'day', 'height', 'namesake'],
});

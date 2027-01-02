import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'gras-notices',
  name: 'FDA reviews of food ingredients',
  homeUrl: 'https://www.hfpappexternal.fda.gov/scripts/fdcc/index.cfm?set=GRASNotices',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 30_000,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  file: {
    url: 'https://www.hfpappexternal.fda.gov/scripts/fdcc/cfc/XMLService.cfm?method=downloadxls&set=GRASNotices',
  },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2027-01-02',
  },
  access: {
    termsUrl: 'https://www.fda.gov/about-fda/about-website/website-policies',
    robotsAllowed: true,
    checkedAt: '2027-01-02',
  },
  attribution: 'U.S. Food and Drug Administration, GRAS Notice Inventory',
  stores: ['title', 'notices', 'substance'],
});

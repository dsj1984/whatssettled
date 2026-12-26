import { defineManifest } from '@whatssettled/adapter-kit';

const query = new URLSearchParams({
  format: 'json',
  columns: '/species@cn,sn,status,desc,listing_date,gn,id',
  sort: '/species@id asc',
  filter: "/species@status in ('Recovery','Extinction')",
});
export const LIST_URL = `https://ecos.fws.gov/ecp/pullreports/catalog/species/report/species/export?${query}`;

export const manifest = defineManifest({
  id: 'esa-delistings',
  name: 'US Fish and Wildlife Service',
  homeUrl: 'https://ecos.fws.gov/ecp/report/species-delisted',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 5000,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  file: { url: LIST_URL },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.fws.gov/disclaimer',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'US Fish and Wildlife Service, Environmental Conservation Online System',
  stores: ['group', 'listed_on', 'name', 'reason', 'species', 'title', 'where'],
});

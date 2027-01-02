import { defineManifest } from '@whatssettled/adapter-kit';

const query = new URLSearchParams({
  format: 'json',
  columns: '/species@cn,sn,status,desc,listing_date,gn,id',
  sort: '/species@id asc',
});
/** Every species that the service ever looked at, with its status today. */
export const SPECIES_URL = `https://ecos.fws.gov/ecp/pullreports/catalog/species/report/species/export?${query}`;
/** Every petition, with the decisions that followed. */
export const PETITIONS_URL =
  'https://ecos.fws.gov/ecp/report/table/petitions-received.json?active=any';

export const manifest = defineManifest({
  id: 'esa-reviews',
  name: 'US Fish and Wildlife Service',
  homeUrl: 'https://ecos.fws.gov/ecp/report/table/petitions-received.html',
  role: 'registry',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 5000,
  timeoutMs: 240_000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  // `fetch` joins the two.
  file: { urls: [SPECIES_URL, PETITIONS_URL] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government. The names of petitioners are not kept',
    checkedAt: '2027-01-02',
  },
  access: {
    termsUrl: 'https://www.fws.gov/disclaimer',
    robotsAllowed: true,
    checkedAt: '2027-01-02',
  },
  attribution: 'US Fish and Wildlife Service, Environmental Conservation Online System',
  stores: ['title', 'decided', 'group', 'name', 'species', 'status', 'where'],
});

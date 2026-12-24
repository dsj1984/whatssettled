import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'itis',
  name: 'Integrated Taxonomic Information System',
  homeUrl: 'https://www.itis.gov/',
  role: 'registry',
  mode: 'lookup',
  kind: 'json-api',
  state: 'shadow',
  cadence: 'weekly',
  minIntervalMs: 10_000,
  staleAfterHours: 240,
  upstream: null,
  tiers: ['empirical'],
  api: {
    baseUrl: 'https://services.itis.gov',
    path: '/',
    query: {
      q: 'hierarchySoFarWRanks:*Class\\:Mammalia* AND rank:(Species OR Subspecies)',
      wt: 'json',
      rows: '40000',
      sort: 'tsn asc',
      fl: 'tsn,nameWOInd,taxonAuthor,usage,unacceptReason,acceptedTSN,updateDate,rank,hierarchySoFarWRanks',
    },
    paging: { style: 'none' },
  },
  license: { spdx: 'CC0-1.0', note: null, checkedAt: '2026-12-24' },
  access: {
    // The service that this reads has no robots.txt, and is meant for programs.
    termsUrl: 'https://www.itis.gov/citation.html',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'Integrated Taxonomic Information System (ITIS), doi.org/10.5066/F7KH0KBK',
  stores: ['title', 'part_of', 'status', 'updated'],
});

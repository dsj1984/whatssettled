import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'community-guide',
  name: 'US Community Preventive Services Task Force',
  // Not thecommunityguide.org, which now belongs to somebody else.
  homeUrl: 'https://thecommunityguide.cdc.gov/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // The list of active findings of November 2024, copied once.
  file: { dir: 'packages/adapters/community-guide/results', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://stacks.cdc.gov/collection_community_guide',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'Community Preventive Services Task Force, all active findings, November 2024',
  stores: ['title', 'finding', 'month', 'subfield', 'topic'],
});

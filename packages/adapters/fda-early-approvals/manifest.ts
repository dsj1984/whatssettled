import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'fda-early-approvals',
  name: 'FDA accelerated approvals',
  homeUrl: 'https://www.fda.gov/drugs/nda-and-bla-approvals/accelerated-approval-program',
  role: 'registry',
  kind: 'file',
  state: 'shadow',
  cadence: 'weekly',
  // The crawl delay that robots.txt asks for.
  minIntervalMs: 30_000,
  staleAfterHours: 240,
  upstream: null,
  tiers: ['empirical'],
  file: { url: 'https://www.fda.gov/drugs/nda-and-bla-approvals/accelerated-approval-program' },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-24',
  },
  access: {
    termsUrl: 'https://www.fda.gov/about-fda/about-website/website-policies',
    robotsAllowed: true,
    checkedAt: '2026-12-24',
  },
  attribution: 'U.S. Food and Drug Administration, lists of accelerated approvals',
  stores: [
    'title',
    'drug',
    'indication',
    'approved_on',
    'decided_on',
    'group',
    'list',
    'trials_due',
  ],
});

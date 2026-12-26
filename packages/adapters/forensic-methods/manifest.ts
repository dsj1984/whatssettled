import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'forensic-methods',
  name: 'US reviews of forensic methods',
  homeUrl:
    'https://www.nist.gov/forensic-science/interdisciplinary-topics/scientific-foundation-reviews',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Finished reviews, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/forensic-methods/answers', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as works of the United States government. The questions are ours',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl:
      'https://www.nist.gov/open/copyright-fair-use-and-licensing-statements-srd-data-software-and-technical-series-publications',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'US National Institute of Standards and Technology and US President’s Council of Advisors on Science and Technology',
  stores: [
    'title',
    'agency',
    'agency_id',
    'decided',
    'details',
    'entry',
    'list',
    'quote',
    'subfield',
    'topic',
    'verdict',
    'word',
  ],
});

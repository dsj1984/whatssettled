import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'earth-answers',
  name: 'USGS, NOAA and WMO',
  homeUrl: 'https://www.usgs.gov/faqs',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Answers to common questions, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/earth-answers/answers', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Works of US agencies are in the public domain. WMO allows its text to be reproduced with a full acknowledgement. The question is ours, with a few words of each answer and a link',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'US Geological Survey, National Oceanic and Atmospheric Administration (NOAA) and World Meteorological Organization (WMO)',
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

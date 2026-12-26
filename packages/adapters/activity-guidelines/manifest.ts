import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'activity-guidelines',
  name: 'US Physical Activity Guidelines Advisory Committee',
  homeUrl:
    'https://odphp.health.gov/our-work/nutrition-physical-activity/physical-activity-guidelines',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/activity-guidelines/results', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://odphp.health.gov/about-odphp/accessibility-privacy-policy',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: '2018 Physical Activity Guidelines Advisory Committee Scientific Report',
  stores: ['finding', 'grade', 'published', 'report', 'subfield', 'title', 'topic', 'url'],
});

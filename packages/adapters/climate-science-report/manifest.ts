import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'climate-science-report',
  name: 'Climate Science Special Report',
  homeUrl: 'https://ntrs.nasa.gov/citations/20180001310',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing needs to be kept up.
  file: { dir: 'packages/adapters/climate-science-report/reports', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'A work of the US government, in the public domain',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://ntrs.nasa.gov/citations/20180001310',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'US Global Change Research Program (2017), Climate Science Special Report: Fourth National Climate Assessment, Volume I',
  stores: ['finding', 'grade', 'published', 'report', 'subfield', 'title', 'topic', 'url'],
});

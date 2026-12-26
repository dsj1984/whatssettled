import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'engineering-answers',
  name: 'Engineering questions that US agencies settled',
  homeUrl:
    'https://www.gsa.gov/governmentwide-initiatives/federal-highperformance-buildings/highperformance-building-clearinghouse/emerging-technology-evaluations',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Finished tests, rulings and prizes, copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/engineering-answers/answers', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as works of the United States government. The questions are ours, and so are words in square brackets',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://www.gsa.gov/website-information/website-policies',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution:
    'US General Services Administration, US Nuclear Regulatory Commission, NASA and US Environmental Protection Agency, as each page says',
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

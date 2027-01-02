import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'us-waters',
  name: 'US Environmental Protection Agency',
  homeUrl: 'https://www.epa.gov/waterdata/attains',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/us-waters/lists', extensions: ['.json'] },
  license: {
    spdx: null,
    note: 'Public domain, as a work of the United States government. The names of the lists are ours',
    checkedAt: '2027-01-02',
  },
  access: {
    termsUrl: 'https://edg.epa.gov/EPA_Data_License.html',
    robotsAllowed: true,
    checkedAt: '2027-01-02',
  },
  attribution: 'US Environmental Protection Agency, ATTAINS, from reports of the states',
  stores: [
    'title',
    'base',
    'decided',
    'details',
    'group',
    'heading',
    'list',
    'lists',
    'note',
    'subfield',
    'word',
  ],
});

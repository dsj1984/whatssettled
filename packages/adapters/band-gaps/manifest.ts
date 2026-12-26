import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'band-gaps',
  name: 'XBandgap, measured band gaps',
  homeUrl: 'https://zenodo.org/records/20777921',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['empirical'],
  // Copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/band-gaps/lists', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Compounds with a band gap above zero, rounded and sorted by us. The measurements were collected by Zhuo, Mansouri Tehrani and Brgoch, https://doi.org/10.1021/acs.jpclett.8b00124',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://zenodo.org/records/20777921',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution: 'Mohamed Tawfik and Wael Badawy',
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

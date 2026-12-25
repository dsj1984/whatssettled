import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'roman-roads',
  name: 'Itiner-e',
  homeUrl: 'https://itiner-e.org/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['interpretive'],
  // One edition of the map, copied once. A page gives its date, so nothing needs to be kept up.
  file: { dir: 'packages/adapters/roman-roads/roads', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'The license of the dataset on Zenodo. Only names and certainty are copied, not the map',
    checkedAt: '2026-12-25',
  },
  access: {
    termsUrl: 'https://zenodo.org/records/17122148',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution:
    'Itiner-e, a high-resolution dataset of roads of the Roman Empire, by Pau de Soto, Adam Pažout and others',
  stores: ['title', 'from', 'to', 'certainty', 'named_in', 'published'],
});

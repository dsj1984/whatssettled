import { defineManifest } from '@whatssettled/adapter-kit';

export const manifest = defineManifest({
  id: 'isidore-manuscripts',
  name: 'Manuscripts of Isidore',
  homeUrl: 'https://db.innovatingknowledge.nl',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'monthly',
  minIntervalMs: 0,
  staleAfterHours: 1500,
  upstream: null,
  tiers: ['interpretive'],
  // Copied once. Nothing here needs to be kept up.
  file: { dir: 'packages/adapters/isidore-manuscripts/answers', extensions: ['.json'] },
  license: {
    spdx: 'CC-BY-4.0',
    note: 'Version 2.3.7 at Zenodo. Changed: we took the dates, their sources and the places, and wrote the questions',
    checkedAt: '2026-12-26',
  },
  access: {
    termsUrl: 'https://creativecommons.org/licenses/by/4.0/',
    robotsAllowed: true,
    checkedAt: '2026-12-26',
  },
  attribution:
    'Evina Steinova, Early Medieval Latin Manuscripts Transmitting the Text of the Etymologiae of Isidore of Seville',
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

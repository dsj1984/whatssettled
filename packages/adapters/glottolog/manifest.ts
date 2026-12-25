import { defineManifest } from '@whatssettled/adapter-kit';

export const TABLE =
  'https://raw.githubusercontent.com/glottolog/glottolog-cldf/master/cldf/languages.csv';

export const manifest = defineManifest({
  id: 'glottolog',
  name: 'Glottolog',
  homeUrl: 'https://glottolog.org/',
  role: 'reference',
  kind: 'file',
  state: 'live',
  cadence: 'weekly',
  minIntervalMs: 1000,
  staleAfterHours: 24 * 16,
  upstream: null,
  tiers: ['empirical'],
  file: { url: TABLE },
  license: { spdx: 'CC-BY-4.0', note: null, checkedAt: '2026-12-25' },
  access: {
    termsUrl: 'https://glottolog.org/legal',
    robotsAllowed: true,
    checkedAt: '2026-12-25',
  },
  attribution: 'Glottolog, Max Planck Institute for Evolutionary Anthropology, glottolog.org',
  stores: ['title', 'kind', 'languages', 'where', 'area'],
});
